// Business rules for MHC-MIS. Pure functions over State: the UI calls these, and so does the seed.
// Every money event writes the customer sub-ledger (txns) AND a balanced journal for the accounting
// revenue module in the same call, so the two can never drift apart.
import type { State, Person, Application, Lease, Payment, PayChannel, Maintenance, Priority, Sale, DocRecord, OwnerType, Channel, JournalLine, Role, UnitKind, Config, AccountTxn } from '../lib/types'
import { now, today, addDays, fill, period as periodOf, monthName, periodLabel, parse, isoDateTime, daysBetween } from '../lib/format'
import { nrisMock, smsMock, emailMock, accountingMock, lmisMock, bankCsv, mockRegistry, airtelMock, mpambaMock } from '../integrations/adapters'

export const COA: Record<string, string> = {
  '1100': 'Bank: collections account', '1110': 'Airtel Money clearing', '1120': 'TNM Mpamba clearing', '1130': 'Cash on hand (counter)',
  '1200': 'Tenant receivables', '1210': 'Sales receivables', '2100': 'Tenant deposits held', '2200': 'Accounts payable: contractors',
  '2400': 'Unallocated receipts (suspense)', '3000': 'Opening balances', '4100': 'Rental income', '4110': 'Ground rent income',
  '4200': 'Penalty income', '4300': 'Property sale proceeds', '5100': 'Repairs and maintenance', '5200': 'Bad debt expense', '5300': 'Mobile money charges',
}
const CLEARING: Record<PayChannel, string> = { 'Airtel Money': '1110', 'TNM Mpamba': '1120', Bank: '1100', Cash: '1130' }

export class RuleError extends Error {}

// ---------- permissions (separation of duties) ----------
export type Perm = 'config' | 'allocate' | 'override' | 'bill' | 'receipt' | 'writeoff' | 'maint' | 'maintApprove' | 'sales' | 'salesApprove' | 'lease'
const MATRIX: Record<Perm, Role[]> = {
  config: ['Administrator'],
  allocate: ['Estates officer', 'Manager', 'Administrator'],
  override: ['Manager'],
  bill: ['Billing officer', 'Administrator'],
  receipt: ['Finance / cashier', 'Administrator'],
  writeoff: ['Manager'],
  maint: ['Maintenance officer', 'Estates officer', 'Manager', 'Administrator'],
  maintApprove: ['Manager', 'Maintenance officer'],
  sales: ['Sales officer', 'Manager', 'Administrator'],
  salesApprove: ['Manager'],
  lease: ['Estates officer', 'Manager', 'Administrator'],
}
export const currentUser = (s: State) => s.users.find(u => u.id === s.currentUserId) || s.users[0]
export const can = (s: State, p: Perm) => MATRIX[p].includes(currentUser(s).role)
export const require = (s: State, p: Perm, what: string) => {
  if (!can(s, p)) throw new RuleError(`Your role (${currentUser(s).role}) cannot ${what}. Allowed: ${MATRIX[p].join(', ')}. Switch role in the top bar to try it.`)
}
export const permRoles = (p: Perm) => MATRIX[p]

// ---------- helpers ----------
export const next = (s: State, key: string, start: number) => { s.counters[key] = (s.counters[key] ?? start - 1) + 1; return s.counters[key] }
const id = (s: State, p: string) => `${p}${next(s, 'id', 1)}`
export function audit(s: State, action: string, entity: string, detail: string, at = now()) {
  const u = currentUser(s)
  s.audit.unshift({ id: id(s, 'au'), at, user: u.name, role: u.role, action, entity, detail })
}
export function logInt(s: State, system: string, direction: 'In' | 'Out', summary: string, status: 'OK' | 'Error' | 'Pending', latencyMs: number, at = now()) {
  s.integrationLog.unshift({ id: id(s, 'il'), at, system, direction, summary, status, latencyMs })
}

export function post(s: State, j: { date: string; ref: string; source: string; memo: string; lines: JournalLine[] }, quiet = false) {
  const dr = j.lines.reduce((a, l) => a + l.debit, 0), cr = j.lines.reduce((a, l) => a + l.credit, 0)
  if (Math.abs(dr - cr) > 0.5) throw new Error(`Unbalanced journal ${j.ref}: ${dr} vs ${cr}`)
  const res = accountingMock.post(j.ref, s.config.accounting.system)
  const jid = id(s, 'jn')
  s.journals.unshift({ id: jid, ...j, glStatus: s.config.accounting.mode === 'Real time' ? 'Posted' : 'Queued', glRef: res.glRef, postedAt: j.date })
  if (!quiet) logInt(s, 'Accounting (' + s.config.accounting.system + ')', 'Out', `Journal ${j.ref} posted: ${j.memo}`, 'OK', res.latencyMs, j.date)
  return jid
}

export const isSaleAcc = (accNo: string) => accNo.startsWith('3')
const recv = (accNo: string) => (isSaleAcc(accNo) ? '1210' : '1200')
export function addTxn(s: State, t: Omit<AccountTxn, 'id'>) { const tx = { id: id(s, 'tx'), ...t }; s.txns.push(tx); return tx }
export const balance = (s: State, accNo: string) => s.txns.reduce((a, t) => (t.accNo === accNo ? a + t.debit - t.credit : a), 0)

export function accountInfo(s: State, accNo: string) {
  const lease = s.leases.find(l => l.accNo === accNo)
  const sale = s.sales.find(x => x.accNo === accNo)
  const personId = lease?.personId || sale?.buyerId
  const person = s.persons.find(p => p.id === personId)
  const unit = s.units.find(u => u.id === (lease?.unitId || sale?.unitId))
  const estate = s.estates.find(e => e.id === unit?.estateId)
  return { lease, sale, person, unit, estate, kind: lease ? 'Tenancy' : sale ? 'Sale' : '' }
}
export const unitLabel = (s: State, unitId?: string) => {
  const u = s.units.find(x => x.id === unitId); if (!u) return ''
  const e = s.estates.find(x => x.id === u.estateId)
  return u.kind === 'Plot' ? `Plot ${u.number}, ${e?.name}, ${e?.city}` : `${u.kind} ${u.number}, Block ${u.block}, ${e?.name}, ${e?.city}`
}
export const shortName = (n: string) => { const p = n.split(' '); return p.length > 1 ? `${p[0][0]}. ${p.slice(1).join(' ')}` : n }

// ---------- messaging ----------
export function message(s: State, opts: { person?: Person; accNo?: string; template: string; vars: Record<string, string | number>; channels: ('SMS' | 'Email' | 'Push' | 'Letter')[]; at?: string; subject?: string }) {
  const t = s.config.templates.find(x => x.id === opts.template)
  if (!t || !opts.person) return
  const lang = opts.person.language
  const body = fill(lang === 'ny' && t.ny ? t.ny : t.en, { ussd: s.config.ussdCode, airtel: s.config.merchant.airtel, mpamba: s.config.merchant.mpamba, ...opts.vars })
  const at = opts.at || now()
  for (const ch of opts.channels) {
    if (ch === 'Letter') continue
    if (ch === 'Email' && !opts.person.email) continue
    const to = ch === 'SMS' ? opts.person.phone : ch === 'Email' ? opts.person.email : opts.person.phone
    const r = ch === 'Email' ? emailMock.send(to, opts.subject || t.name, body) : smsMock.send(to, body)
    s.messages.unshift({ id: id(s, 'ms'), channel: ch, to, accNo: opts.accNo, subject: ch === 'Email' ? (opts.subject || 'MHC: ' + t.name) : undefined, body, template: t.name, sentAt: at, status: r.status, language: lang })
  }
}

// ---------- documents (embedded DMS) ----------
export function addDoc(s: State, d: { ownerType: OwnerType; ownerId: string; name: string; category: string; mime?: string; size?: number; dataUrl?: string; html?: string; text?: string; at?: string }) {
  const prev = s.docs.filter(x => x.ownerType === d.ownerType && x.ownerId === d.ownerId && x.name === d.name)
  const retention = ({ 'Lease agreement': '7 years after lease end', 'NRIS consent': '7 years', 'Receipt': '7 years', 'Demand letter': '7 years after case closed', 'Valuation report': 'Permanent', 'Sale agreement': 'Permanent', 'Title deed': 'Permanent', 'Photo': '5 years' } as Record<string, string>)[d.category] || '7 years'
  const doc: DocRecord = { id: id(s, 'dc'), ownerType: d.ownerType, ownerId: d.ownerId, name: d.name, category: d.category, mime: d.mime || 'text/html', size: d.size || (d.html?.length ?? 2000), dataUrl: d.dataUrl, html: d.html, text: d.text || d.name, uploadedAt: d.at || now(), uploadedBy: currentUser(s).name, version: prev.length + 1, retention, legalHold: false }
  s.docs.unshift(doc)
  return doc
}

// ---------- NRIS ----------
export function verifyPerson(s: State, p: Person, at = now()) {
  const r = nrisMock.verify({ nationalId: p.nationalId, name: p.name, dob: p.dob }, { outage: s.config.nrisOutage })
  logInt(s, 'NRB / NRIS', 'Out', `Verify ID ${p.nationalId}: ${r.status}. ${r.reason}`, r.status === 'Unavailable' ? 'Error' : 'OK', r.latencyMs, at)
  p.nrisStatus = r.status === 'Verified' ? 'Verified' : r.status === 'Failed' ? 'Failed' : 'Pending verification'
  p.nrisRef = r.ref; p.nrisCheckedAt = at
  return r
}

// ---------- applications & allocation ----------
export function score(cfg: Config, a: Pick<Application, 'incomeBand' | 'household' | 'employerScheme' | 'appliedAt'>, at = now()) {
  const sc = cfg.scoring
  const inc = a.incomeBand === 'Low' ? sc.incomeLow : a.incomeBand === 'Middle' ? sc.incomeMiddle : sc.incomeHigh
  const months = Math.max(0, Math.floor(daysBetween(a.appliedAt, at) / 30))
  return inc + Math.min(a.household, sc.maxHousehold) * sc.perHouseholdMember + months * sc.perMonthWaiting + (a.employerScheme ? sc.employerScheme : 0)
}
export function rescore(s: State) { for (const a of s.applications) if (a.status === 'Waiting' || a.status === 'Pending verification') a.score = score(s.config, a) }
export function queue(s: State) {
  return s.applications.filter(a => a.status === 'Waiting').sort((a, b) => b.score - a.score || a.appliedAt.localeCompare(b.appliedAt))
}
export function queuePosition(s: State, appId: string) {
  const app = s.applications.find(a => a.id === appId); if (!app) return 0
  const q = queue(s).filter(a => a.estateId === app.estateId)
  return q.findIndex(a => a.id === appId) + 1
}

export function findOrCreatePerson(s: State, inp: { nationalId: string; name: string; dob: string; gender: 'F' | 'M'; phone: string; email: string; language: 'en' | 'ny'; employer: string }) {
  const nid = inp.nationalId.trim().toUpperCase()
  let p = s.persons.find(x => x.nationalId === nid)
  if (!p) { p = { id: id(s, 'p'), ...inp, nationalId: nid, nrisStatus: 'Not checked', nrisRef: '', nrisCheckedAt: '', pin: '1234' }; s.persons.push(p) }
  return p
}

export function createApplication(s: State, inp: { nationalId: string; name: string; dob: string; gender: 'F' | 'M'; phone: string; email: string; language: 'en' | 'ny'; employer: string; estateId: string; kind: UnitKind; bedrooms: number; incomeBand: 'Low' | 'Middle' | 'High'; household: number; employerScheme: boolean; channel: Channel; consent: boolean }, at = now(), quiet = false) {
  if (!inp.consent) throw new RuleError('The applicant must consent to the national ID check before the application is accepted.')
  if (!inp.name.trim() || !inp.nationalId.trim() || !inp.phone.trim()) throw new RuleError('Name, national ID and phone number are required.')
  const p = findOrCreatePerson(s, inp)
  const open = s.applications.find(a => a.personId === p.id && ['Pending verification', 'Waiting', 'Offered'].includes(a.status))
  if (open) throw new RuleError(`This person already has an open application (${open.ref}).`)
  const consent = addDoc(s, { ownerType: 'person', ownerId: p.id, name: `NRIS consent - ${p.name}`, category: 'NRIS consent', text: `consent national id check ${p.name} ${p.nationalId} via ${inp.channel}`, at })
  p.consentDocId = consent.id
  const r = verifyPerson(s, p, at)
  const ref = `APP-${new Date(parse(at)).getFullYear()}-${String(next(s, 'app', 101)).padStart(4, '0')}`
  const app: Application = { id: id(s, 'ap'), ref, personId: p.id, estateId: inp.estateId, kind: inp.kind, bedrooms: inp.bedrooms, incomeBand: inp.incomeBand, household: inp.household, employerScheme: inp.employerScheme, channel: inp.channel, appliedAt: at, score: 0, status: r.status === 'Verified' ? 'Waiting' : r.status === 'Failed' ? 'Rejected' : 'Pending verification', notes: r.status === 'Failed' ? r.reason : undefined }
  app.score = score(s.config, app, at)
  s.applications.push(app)
  addDoc(s, { ownerType: 'application', ownerId: app.id, name: `Application form ${ref}`, category: 'Application form', text: `application ${ref} ${p.name} ${inp.channel}`, at })
  if (!quiet) {
    audit(s, 'Application received', ref, `${p.name} via ${inp.channel}. NRIS: ${r.status}`, at)
    const pos = app.status === 'Waiting' ? queuePosition(s, app.id) : 0
    message(s, { person: p, template: app.status === 'Rejected' ? 'app_failed' : 'app_received', vars: { ref, pos, reason: r.reason }, channels: ['SMS', 'Email'], at })
  }
  return { app, result: r }
}

export function reverifyPending(s: State) {
  let n = 0
  for (const a of s.applications.filter(x => x.status === 'Pending verification')) {
    const p = s.persons.find(x => x.id === a.personId)!; const r = verifyPerson(s, p)
    if (r.status === 'Verified') { a.status = 'Waiting'; n++ } else if (r.status === 'Failed') { a.status = 'Rejected'; a.notes = r.reason }
  }
  audit(s, 'NRIS re-check', 'Applications', `${n} pending applications verified`)
  return n
}

export function offerUnit(s: State, appId: string, unitId: string, overrideReason?: string) {
  require(s, 'allocate', 'make allocation offers')
  const app = s.applications.find(a => a.id === appId)!; const unit = s.units.find(u => u.id === unitId)!
  if (unit.status !== 'Vacant') throw new RuleError('Only vacant units can be offered.')
  const q = queue(s).filter(a => a.estateId === app.estateId)
  const top = q[0]
  if (top && top.id !== app.id) {
    if (!overrideReason?.trim()) throw new RuleError(`${top.ref} is ahead in the queue for this estate. Offering out of order needs a written reason and a Manager's approval.`)
    if (!can(s, 'override')) throw new RuleError(`Out-of-queue offers need a second approval by a Manager. Your role is ${currentUser(s).role}.`)
    app.overrideReason = overrideReason; app.approvedBy = currentUser(s).name
  }
  app.status = 'Offered'; app.offeredUnitId = unitId; unit.status = 'Reserved'
  const p = s.persons.find(x => x.id === app.personId)!
  message(s, { person: p, template: 'offer', vars: { unit: unitLabel(s, unitId), rent: unit.monthlyRent.toLocaleString('en-GB'), ref: app.ref }, channels: ['SMS', 'Email', 'Push'] })
  audit(s, overrideReason ? 'Offer made (queue override)' : 'Offer made', app.ref, `${unit.mhcNo} offered to ${p.name}${overrideReason ? '. Reason: ' + overrideReason : ''}`)
}

export function declineOffer(s: State, appId: string) {
  const app = s.applications.find(a => a.id === appId)!; const unit = s.units.find(u => u.id === app.offeredUnitId)
  if (unit) unit.status = 'Vacant'
  app.status = 'Waiting'; app.offeredUnitId = undefined
  audit(s, 'Offer declined', app.ref, 'Applicant returned to the queue')
}

export function acceptOffer(s: State, appId: string, at = now(), quiet = false) {
  const app = s.applications.find(a => a.id === appId)!; const unit = s.units.find(u => u.id === app.offeredUnitId)!
  const p = s.persons.find(x => x.id === app.personId)!
  const lease = createLease(s, { unitId: unit.id, personId: p.id, start: at.slice(0, 10), quiet, at })
  app.status = 'Allocated'; app.leaseId = lease.id
  if (!quiet) audit(s, 'Offer accepted', app.ref, `Draft lease ${lease.accNo} created for ${unit.mhcNo}`, at)
  return lease
}

export function createLease(s: State, o: { unitId: string; personId: string; start: string; quiet?: boolean; at?: string; accNo?: string }) {
  const unit = s.units.find(u => u.id === o.unitId)!
  const accNo = o.accNo || String(next(s, 'acc', 10234))
  const startD = parse(o.start); const end = new Date(startD.getFullYear() + 2, startD.getMonth(), startD.getDate())
  const lease: Lease = { id: id(s, 'ls'), accNo, unitId: unit.id, personId: o.personId, start: o.start.slice(0, 10), end: isoDateTime(end).slice(0, 10), monthlyRent: unit.kind === 'Plot' ? Math.round(unit.groundRentYear / 12) : unit.monthlyRent, deposit: unit.kind === 'Plot' ? 0 : unit.monthlyRent * 2, status: 'Draft', signed: false, incomeType: unit.kind === 'Plot' ? 'Ground rent' : 'Rent' }
  s.leases.push(lease); unit.status = 'Reserved'
  addDoc(s, { ownerType: 'lease', ownerId: lease.id, name: `Lease agreement ${accNo} (unsigned)`, category: 'Lease agreement', text: `lease agreement ${accNo} ${unit.mhcNo}`, at: o.at })
  return lease
}

export function signLease(s: State, leaseId: string, at = now(), quiet = false) {
  if (!quiet) require(s, 'lease', 'activate leases')
  const l = s.leases.find(x => x.id === leaseId)!; const unit = s.units.find(u => u.id === l.unitId)!
  const p = s.persons.find(x => x.id === l.personId)!
  if (p.nrisStatus !== 'Verified') throw new RuleError('The tenant must be NRIS verified before a lease is signed.')
  l.signed = true; l.status = 'Active'; unit.status = 'Occupied'
  addDoc(s, { ownerType: 'lease', ownerId: l.id, name: `Lease agreement ${l.accNo} (e-signed)`, category: 'Lease agreement', text: `lease agreement signed ${l.accNo} ${unit.mhcNo} ${p.name}`, at })
  if (l.deposit > 0) {
    const ref = `DEP-${l.accNo}`
    const jid = post(s, { date: at, ref, source: 'Deposit raised', memo: `Deposit for ${l.accNo}`, lines: [{ account: '1200', debit: l.deposit, credit: 0, estateId: unit.estateId, accNo: l.accNo }, { account: '2100', debit: 0, credit: l.deposit, estateId: unit.estateId, accNo: l.accNo }] }, quiet)
    addTxn(s, { accNo: l.accNo, date: at, type: 'Deposit bill', description: 'Security deposit (2 months)', debit: l.deposit, credit: 0, ref, journalId: jid })
  }
  if (!quiet) {
    audit(s, 'Lease activated', l.accNo, `${p.name}, ${unit.mhcNo}, MWK ${l.monthlyRent}/month`, at)
    message(s, { person: p, accNo: l.accNo, template: 'welcome', vars: { name: p.name.split(' ')[0], acc: l.accNo, unit: unitLabel(s, unit.id), deposit: l.deposit.toLocaleString('en-GB') }, channels: ['SMS', 'Email'], at })
  }
}

// ---------- billing ----------
export function billingPeriods(s: State) { return [...new Set(s.txns.filter(t => t.type === 'Bill' && t.period).map(t => t.period!))].sort() }
export function runBilling(s: State, per: string, at = now(), quiet = false) {
  if (!quiet) require(s, 'bill', 'run billing')
  let count = 0, total = 0
  for (const l of s.leases.filter(x => x.status === 'Active' || x.status === 'Notice')) {
    if (s.txns.some(t => t.accNo === l.accNo && t.period === per && t.type === 'Bill')) continue
    if (l.start.slice(0, 7) > per) continue
    const unit = s.units.find(u => u.id === l.unitId)!
    const ref = `BL-${per.replace('-', '')}-${l.accNo}`
    const inc = l.incomeType === 'Ground rent' ? '4110' : '4100'
    const jid = post(s, { date: at, ref, source: 'Bill raised', memo: `${l.incomeType} ${periodLabel(per)} ${l.accNo}`, lines: [{ account: '1200', debit: l.monthlyRent, credit: 0, estateId: unit.estateId, accNo: l.accNo }, { account: inc, debit: 0, credit: l.monthlyRent, estateId: unit.estateId, accNo: l.accNo }] }, quiet)
    addTxn(s, { accNo: l.accNo, date: at, type: 'Bill', description: `${l.incomeType} for ${periodLabel(per)}`, debit: l.monthlyRent, credit: 0, ref, period: per, journalId: jid })
    count++; total += l.monthlyRent
    if (!quiet) {
      const p = s.persons.find(x => x.id === l.personId)!
      message(s, { person: p, accNo: l.accNo, template: 'bill', vars: { month: monthName(per), amount: l.monthlyRent.toLocaleString('en-GB'), acc: l.accNo, due: `${s.config.dueDay} ${monthName(per).slice(0, 3)}`, balance: balance(s, l.accNo).toLocaleString('en-GB') }, channels: ['SMS', 'Email', 'Push'], at, subject: `MHC bill for ${monthName(per)} - account ${l.accNo}` })
    }
  }
  for (const sale of s.sales.filter(x => x.status === 'Paying instalments')) {
    if (s.txns.some(t => t.accNo === sale.accNo && t.period === per && t.type === 'Instalment')) continue
    const paidInst = s.txns.filter(t => t.accNo === sale.accNo && t.ref.startsWith('IN-')).length
    if (paidInst >= sale.months) continue
    const amt = instalmentAmount(sale); const unit = s.units.find(u => u.id === sale.unitId)!
    const ref = `IN-${per.replace('-', '')}-${sale.accNo}`
    const jid = post(s, { date: at, ref, source: 'Sale instalment', memo: `Instalment ${paidInst + 1}/${sale.months} ${sale.accNo}`, lines: [{ account: '1210', debit: amt, credit: 0, estateId: unit.estateId, accNo: sale.accNo }, { account: '4300', debit: 0, credit: amt, estateId: unit.estateId, accNo: sale.accNo }] }, quiet)
    addTxn(s, { accNo: sale.accNo, date: at, type: 'Instalment', description: `Instalment ${paidInst + 1} of ${sale.months} (${periodLabel(per)})`, debit: amt, credit: 0, ref, period: per, journalId: jid })
    count++; total += amt
    if (!quiet) { const p = s.persons.find(x => x.id === sale.buyerId); message(s, { person: p, accNo: sale.accNo, template: 'instalment', vars: { n: paidInst + 1, of: sale.months, amount: amt.toLocaleString('en-GB'), acc: sale.accNo }, channels: ['SMS', 'Email'], at }) }
  }
  if (!quiet) audit(s, 'Billing run', periodLabel(per), `${count} bills, MWK ${total.toLocaleString('en-GB')}`, at)
  return { count, total }
}
export const instalmentAmount = (sale: Sale) => Math.round((sale.agreedPrice * (1 - sale.depositPct / 100)) / sale.months)

export function arrearsAccounts(s: State) {
  return s.leases.filter(l => l.status !== 'Draft').map(l => ({ l, bal: balance(s, l.accNo) })).filter(x => x.bal > 0)
}

// Balance that is past its due date: bills whose due day (dueDay of the billed month) is still ahead are excluded.
export function overdueBalance(s: State, accNo: string, at = now()) {
  const notDue = s.txns.filter(t => t.accNo === accNo && t.type === 'Bill' && t.period && `${t.period}-${String(s.config.dueDay).padStart(2, '0')}T23:59` > at).reduce((a, t) => a + t.debit, 0)
  return Math.max(0, balance(s, accNo) - notDue)
}
export function runReminderStage(s: State, stageId: string, at = now()) {
  require(s, 'bill', 'send reminders')
  const st = s.config.reminderStages.find(x => x.id === stageId)!
  let n = 0, penalties = 0, cases = 0
  for (const { l, bal: total } of arrearsAccounts(s)) {
    const p = s.persons.find(x => x.id === l.personId)!; const unit = s.units.find(u => u.id === l.unitId)!
    // Stages from "overdue" onwards only chase money past its due date; earlier stages remind about the coming bill.
    const bal = st.day >= 7 ? overdueBalance(s, l.accNo, at) : total
    if (bal <= 0) continue
    if (st.action === 'penalty') {
      const amt = Math.round(bal * s.config.penaltyPct / 100)
      const ref = `PN-${at.slice(0, 7).replace('-', '')}-${l.accNo}`
      if (amt > 0 && !s.txns.some(t => t.ref === ref)) {
        const jid = post(s, { date: at, ref, source: 'Penalty raised', memo: `Late payment penalty ${l.accNo}`, lines: [{ account: '1200', debit: amt, credit: 0, estateId: unit.estateId, accNo: l.accNo }, { account: '4200', debit: 0, credit: amt, estateId: unit.estateId, accNo: l.accNo }] })
        addTxn(s, { accNo: l.accNo, date: at, type: 'Penalty', description: `Late payment penalty ${s.config.penaltyPct}%`, debit: amt, credit: 0, ref, journalId: jid })
        penalties += amt
      }
    }
    if (st.action === 'case' && !l.arrearsCase) {
      l.arrearsCase = { openedAt: at, stage: 'Demand letter issued' }
      addDoc(s, { ownerType: 'lease', ownerId: l.id, name: `Demand letter ${l.accNo}`, category: 'Demand letter', text: `demand letter arrears ${l.accNo} ${p.name} ${bal}`, at })
      cases++
    }
    message(s, { person: p, accNo: l.accNo, template: st.template, vars: { amount: (st.day >= 7 ? overdueBalance(s, l.accNo, at) : balance(s, l.accNo)).toLocaleString('en-GB'), acc: l.accNo, name: p.name.split(' ')[0] }, channels: st.channels, at, subject: `MHC: ${st.label} - account ${l.accNo}` })
    n++
  }
  audit(s, 'Reminder stage run', st.label, `${n} accounts messaged${penalties ? `, penalties MWK ${penalties.toLocaleString('en-GB')}` : ''}${cases ? `, ${cases} arrears cases opened` : ''}`, at)
  return { n, penalties, cases }
}

// ---------- payments ----------
export function validateAccount(s: State, accNo: string) {
  const info = accountInfo(s, accNo.trim())
  if (!info.person) return null
  return { name: shortName(info.person.name), due: Math.max(0, balance(s, accNo.trim())), info }
}

export function receivePayment(s: State, inp: { channel: PayChannel; accNo: string; amount: number; txnId: string; msisdn?: string; at?: string; narrative?: string; quiet?: boolean; payerName?: string }) {
  const at = inp.at || now(); const quiet = !!inp.quiet
  if (!(inp.amount > 0)) throw new RuleError('Amount must be greater than zero.')
  const sys = inp.channel === 'Bank' ? 'Bank statement' : inp.channel === 'Cash' ? 'Cashier' : inp.channel
  if (s.payments.some(p => p.txnId === inp.txnId && p.channel === inp.channel)) {
    const dup: Payment = { id: id(s, 'py'), txnId: inp.txnId, channel: inp.channel, accNo: inp.accNo, amount: inp.amount, msisdn: inp.msisdn || '', receivedAt: at, status: 'Duplicate rejected', receiptNo: '', payerName: inp.payerName || '', settled: true, fee: 0 }
    s.payments.unshift(dup)
    logInt(s, sys, 'In', `Callback ${inp.txnId} rejected: duplicate transaction ID`, 'Error', 40, at)
    audit(s, 'Duplicate payment rejected', inp.txnId, `${inp.channel} MWK ${inp.amount}`, at)
    return dup
  }
  const info = accountInfo(s, inp.accNo.trim())
  const clearing = CLEARING[inp.channel]
  const fee = inp.channel === 'Airtel Money' || inp.channel === 'TNM Mpamba' ? Math.round(inp.amount * s.config.mobileMoneyFeePct / 100) : 0
  const pay: Payment = { id: id(s, 'py'), txnId: inp.txnId, channel: inp.channel, accNo: inp.accNo.trim(), amount: inp.amount, msisdn: inp.msisdn || '', receivedAt: at, status: 'Matched', receiptNo: '', payerName: inp.payerName || info.person?.name || '', settled: inp.channel === 'Bank' || inp.channel === 'Cash', fee, narrative: inp.narrative }
  if (!info.person) {
    pay.status = 'Suspense'
    pay.journalId = post(s, { date: at, ref: inp.txnId, source: 'Payment to suspense', memo: `Unmatched ${inp.channel} receipt, ref "${inp.accNo}"`, lines: [{ account: clearing, debit: inp.amount, credit: 0 }, { account: '2400', debit: 0, credit: inp.amount }] }, quiet)
    s.payments.unshift(pay)
    if (!quiet) { logInt(s, sys, 'In', `Payment ${inp.txnId} MWK ${inp.amount}: account "${inp.accNo}" not found, sent to suspense`, 'OK', 120, at); audit(s, 'Payment to suspense', inp.txnId, `MWK ${inp.amount} ${inp.channel}`, at) }
    return pay
  }
  const estateId = info.unit?.estateId
  pay.receiptNo = `RC-${String(next(s, 'rc', 500001))}`
  pay.journalId = post(s, { date: at, ref: pay.receiptNo, source: 'Payment received', memo: `${inp.channel} ${inp.txnId} for ${inp.accNo}`, lines: [{ account: clearing, debit: inp.amount, credit: 0, estateId, accNo: inp.accNo }, { account: recv(inp.accNo), debit: 0, credit: inp.amount, estateId, accNo: inp.accNo }] }, quiet)
  addTxn(s, { accNo: pay.accNo, date: at, type: 'Payment', description: `Payment ${inp.channel} ${inp.txnId}`, debit: 0, credit: inp.amount, ref: pay.receiptNo, journalId: pay.journalId })
  s.payments.unshift(pay)
  if (!quiet) {
    logInt(s, sys, 'In', `Payment ${inp.txnId} MWK ${inp.amount} for ${inp.accNo}: matched, receipt ${pay.receiptNo}`, 'OK', 150, at)
    audit(s, 'Payment receipted', pay.receiptNo, `${inp.accNo} MWK ${inp.amount} via ${inp.channel}`, at)
    const bal = balance(s, pay.accNo)
    message(s, { person: info.person, accNo: pay.accNo, template: 'receipt', vars: { amount: inp.amount.toLocaleString('en-GB'), ref: inp.txnId, balance: Math.max(0, bal).toLocaleString('en-GB'), acc: pay.accNo, receipt: pay.receiptNo }, channels: ['SMS', 'Email', 'Push'], at, subject: `MHC receipt ${pay.receiptNo}` })
    addDoc(s, { ownerType: info.lease ? 'lease' : 'sale', ownerId: (info.lease?.id || info.sale?.id)!, name: `Receipt ${pay.receiptNo}`, category: 'Receipt', text: `receipt ${pay.receiptNo} ${inp.txnId} ${inp.amount} ${pay.accNo}`, at })
    if (info.sale) saleAfterPayment(s, info.sale, at)
    if (info.lease?.arrearsCase && bal <= 0) { info.lease.arrearsCase = undefined; audit(s, 'Arrears case closed', pay.accNo, 'Balance cleared', at) }
  }
  return pay
}

export function mobilePush(s: State, channel: 'Airtel Money' | 'TNM Mpamba', msisdn: string, amount: number, accNo: string) {
  const adapter = channel === 'Airtel Money' ? airtelMock : mpambaMock
  const cb = adapter.pushPayment(msisdn, amount, accNo)
  logInt(s, channel, 'Out', `Push request MWK ${amount} to ${msisdn} for ${accNo}; customer approved with PIN`, 'OK', 900)
  return receivePayment(s, { channel, accNo, amount, txnId: cb.txnId, msisdn })
}

export function clearSuspense(s: State, payId: string, accNo: string) {
  require(s, 'receipt', 'clear suspense items')
  const pay = s.payments.find(p => p.id === payId)!; const info = accountInfo(s, accNo)
  if (!info.person) throw new RuleError(`Account ${accNo} does not exist.`)
  pay.accNo = accNo; pay.status = 'Cleared from suspense'; pay.receiptNo = `RC-${String(next(s, 'rc', 500001))}`
  const estateId = info.unit?.estateId
  const jid = post(s, { date: now(), ref: pay.receiptNo, source: 'Suspense cleared', memo: `${pay.txnId} allocated to ${accNo}`, lines: [{ account: '2400', debit: pay.amount, credit: 0 }, { account: recv(accNo), debit: 0, credit: pay.amount, estateId, accNo }] })
  addTxn(s, { accNo, date: now(), type: 'Payment', description: `Payment ${pay.channel} ${pay.txnId} (from suspense)`, debit: 0, credit: pay.amount, ref: pay.receiptNo, journalId: jid })
  message(s, { person: info.person, accNo, template: 'receipt', vars: { amount: pay.amount.toLocaleString('en-GB'), ref: pay.txnId, balance: Math.max(0, balance(s, accNo)).toLocaleString('en-GB'), acc: accNo, receipt: pay.receiptNo }, channels: ['SMS'] })
  audit(s, 'Suspense cleared', pay.txnId, `Allocated to ${accNo}`)
}

export function settle(s: State, channel: 'Airtel Money' | 'TNM Mpamba', at = now(), quiet = false) {
  if (!quiet) require(s, 'receipt', 'record settlements')
  const items = s.payments.filter(p => p.channel === channel && !p.settled && (p.status === 'Matched' || p.status === 'Suspense' || p.status === 'Cleared from suspense'))
  if (!items.length) return { n: 0, gross: 0, fee: 0 }
  const gross = items.reduce((a, p) => a + p.amount, 0), fee = items.reduce((a, p) => a + p.fee, 0)
  post(s, { date: at, ref: `ST-${channel === 'Airtel Money' ? 'AM' : 'MP'}-${at.slice(0, 10).replace(/-/g, '')}`, source: 'Mobile money settlement', memo: `${channel} settlement of ${items.length} payments`, lines: [{ account: '1100', debit: gross - fee, credit: 0 }, { account: '5300', debit: fee, credit: 0 }, { account: CLEARING[channel], debit: 0, credit: gross }] }, quiet)
  items.forEach(p => (p.settled = true))
  if (!quiet) { logInt(s, channel, 'In', `Settlement report: ${items.length} transactions, gross MWK ${gross.toLocaleString('en-GB')}, fees MWK ${fee.toLocaleString('en-GB')}. Reconciled with no differences.`, 'OK', 600, at); audit(s, 'Settlement reconciled', channel, `${items.length} items, MWK ${gross}`, at) }
  return { n: items.length, gross, fee }
}

export function importBankStatement(s: State, text: string) {
  require(s, 'receipt', 'import bank statements')
  const rows = bankCsv.parseStatement(text)
  const out = rows.map(r => {
    const m = r.narrative.match(/\b([13]\d{4})\b/) || r.ref.match(/\b([13]\d{4})\b/)
    return receivePayment(s, { channel: 'Bank', accNo: m ? m[1] : r.narrative.slice(0, 20), amount: r.amount, txnId: r.ref, narrative: r.narrative, payerName: '' })
  })
  logInt(s, 'Bank statement', 'In', `Statement imported: ${rows.length} lines, ${out.filter(p => p.status === 'Matched').length} matched, ${out.filter(p => p.status === 'Suspense').length} to suspense`, 'OK', 300)
  return out
}

export function writeOff(s: State, accNo: string, amount: number, reason: string) {
  require(s, 'writeoff', 'approve write-offs')
  const info = accountInfo(s, accNo)
  const ref = `WO-${accNo}-${next(s, 'wo', 1)}`
  const jid = post(s, { date: now(), ref, source: 'Write-off approved', memo: `Write-off ${accNo}: ${reason}`, lines: [{ account: '5200', debit: amount, credit: 0, estateId: info.unit?.estateId, accNo }, { account: recv(accNo), debit: 0, credit: amount, estateId: info.unit?.estateId, accNo }] })
  addTxn(s, { accNo, date: now(), type: 'Write-off', description: `Write-off: ${reason}`, debit: 0, credit: amount, ref, journalId: jid })
  audit(s, 'Write-off approved', accNo, `MWK ${amount}: ${reason}`)
}

export function requestPlan(s: State, leaseId: string, months: number, channel: string) {
  const l = s.leases.find(x => x.id === leaseId)!; const bal = balance(s, l.accNo)
  if (bal <= 0) throw new RuleError('There are no arrears to spread.')
  l.paymentPlan = { months, amount: Math.ceil(bal / months / 100) * 100, status: 'Requested', requestedAt: now(), channel }
  audit(s, 'Payment plan requested', l.accNo, `${months} months via ${channel}`)
  return l.paymentPlan
}
export function decidePlan(s: State, leaseId: string, approve: boolean) {
  require(s, 'bill', 'decide payment plans')
  const l = s.leases.find(x => x.id === leaseId)!; if (!l.paymentPlan) return
  l.paymentPlan.status = approve ? 'Approved' : 'Rejected'
  const p = s.persons.find(x => x.id === l.personId)!
  message(s, { person: p, accNo: l.accNo, template: approve ? 'plan_ok' : 'plan_no', vars: { acc: l.accNo, months: l.paymentPlan.months, amount: l.paymentPlan.amount.toLocaleString('en-GB') }, channels: ['SMS'] })
  audit(s, approve ? 'Payment plan approved' : 'Payment plan rejected', l.accNo, `${l.paymentPlan.months} x MWK ${l.paymentPlan.amount}`)
}

export function moveOut(s: State, leaseId: string, damages: number, refundChannel: string) {
  require(s, 'lease', 'end leases')
  const l = s.leases.find(x => x.id === leaseId)!; const unit = s.units.find(u => u.id === l.unitId)!
  const at = now()
  if (damages > 0) {
    const ref = `DM-${l.accNo}`
    const jid = post(s, { date: at, ref, source: 'Damage charge', memo: `Move-out damage ${l.accNo}`, lines: [{ account: '1200', debit: damages, credit: 0, estateId: unit.estateId, accNo: l.accNo }, { account: '5100', debit: 0, credit: damages, estateId: unit.estateId, accNo: l.accNo }] })
    addTxn(s, { accNo: l.accNo, date: at, type: 'Adjustment', description: 'Damage found at move-out inspection', debit: damages, credit: 0, ref, journalId: jid })
  }
  const paidDeposit = l.deposit // assume deposit was billed; amount held
  const bal = balance(s, l.accNo)
  const applied = Math.max(0, Math.min(paidDeposit, bal))
  const refund = paidDeposit - applied
  const lines: JournalLine[] = [{ account: '2100', debit: paidDeposit, credit: 0, estateId: unit.estateId, accNo: l.accNo }]
  if (applied) lines.push({ account: '1200', debit: 0, credit: applied, estateId: unit.estateId, accNo: l.accNo })
  if (refund) lines.push({ account: '1100', debit: 0, credit: refund, estateId: unit.estateId, accNo: l.accNo })
  if (paidDeposit > 0) {
    const jid = post(s, { date: at, ref: `DR-${l.accNo}`, source: 'Deposit refund', memo: `Deposit settled ${l.accNo}: applied ${applied}, refunded ${refund} by ${refundChannel}`, lines })
    if (applied) addTxn(s, { accNo: l.accNo, date: at, type: 'Deposit refund', description: 'Deposit applied to balance', debit: 0, credit: applied, ref: `DR-${l.accNo}`, journalId: jid })
  }
  l.status = 'Ended'; unit.status = 'Vacant'
  const p = s.persons.find(x => x.id === l.personId)!
  message(s, { person: p, accNo: l.accNo, template: 'moveout', vars: { acc: l.accNo, refund: refund.toLocaleString('en-GB'), channel: refundChannel, balance: Math.max(0, balance(s, l.accNo)).toLocaleString('en-GB') }, channels: ['SMS', 'Email'] })
  audit(s, 'Lease ended', l.accNo, `Damages MWK ${damages}, deposit applied ${applied}, refunded ${refund}`)
  return { applied, refund, remaining: balance(s, l.accNo) }
}

// ---------- maintenance ----------
export function createMaintenance(s: State, inp: { unitId: string; category: string; description: string; priority: Priority; channel: Channel; reportedBy: string; accNo?: string }, at = now(), quiet = false) {
  if (!inp.description.trim()) throw new RuleError('Describe the problem.')
  const ref = `MR-${String(next(s, 'mr', 2401)).padStart(5, '0')}`
  const m: Maintenance = { id: id(s, 'mr'), ref, unitId: inp.unitId, accNo: inp.accNo, reportedBy: inp.reportedBy, channel: inp.channel, category: inp.category, description: inp.description, priority: inp.priority, status: 'Reported', estimate: 0, actualCost: 0, contractor: '', createdAt: at, slaDue: addDays(at, Math.round(s.config.sla[inp.priority] / 24)), history: [{ at, by: inp.reportedBy, note: `Reported via ${inp.channel}` }] }
  s.maintenance.unshift(m)
  if (!quiet) {
    audit(s, 'Repair reported', ref, `${unitLabel(s, inp.unitId)}: ${inp.category} (${inp.priority})`, at)
    const lease = s.leases.find(l => l.unitId === inp.unitId && l.status !== 'Ended'); const p = s.persons.find(x => x.id === lease?.personId)
    message(s, { person: p, accNo: lease?.accNo, template: 'repair_ack', vars: { ref, priority: inp.priority, due: addDays(at, Math.round(s.config.sla[inp.priority] / 24)).slice(0, 10) }, channels: ['SMS'], at })
  }
  return m
}
export function advanceMaintenance(s: State, mid: string, step: { to: Maintenance['status']; estimate?: number; contractor?: string; cost?: number; rating?: number; note?: string }, at = now(), quiet = false) {
  const m = s.maintenance.find(x => x.id === mid)!; const u = currentUser(s)
  if (!quiet) require(s, 'maint', 'update repairs')
  if (step.to === 'Inspected') { if (!(step.estimate! > 0)) throw new RuleError('Enter the inspection estimate.'); m.estimate = step.estimate! }
  if (step.to === 'Approved') {
    if (!quiet && m.estimate > s.config.maintenanceApprovalLimit && u.role !== 'Manager') throw new RuleError(`Estimates above MWK ${s.config.maintenanceApprovalLimit.toLocaleString('en-GB')} need a Manager's approval.`)
    m.approvedBy = u.name
  }
  if (step.to === 'In progress') { if (!step.contractor) throw new RuleError('Choose a team or contractor.'); m.contractor = step.contractor; const unit = s.units.find(x => x.id === m.unitId)!; if (unit.status === 'Vacant') unit.status = 'Under repair' }
  if (step.to === 'Completed') {
    if (!(step.cost! > 0)) throw new RuleError('Enter the actual cost.')
    m.actualCost = step.cost!
    const unit = s.units.find(x => x.id === m.unitId)!; if (unit.status === 'Under repair') unit.status = 'Vacant'
    post(s, { date: at, ref: m.ref, source: 'Repair cost', memo: `${m.category} at ${unit.mhcNo} by ${m.contractor}`, lines: [{ account: '5100', debit: step.cost!, credit: 0, estateId: unit.estateId }, { account: '2200', debit: 0, credit: step.cost!, estateId: unit.estateId }] }, quiet)
    if (!quiet) { const lease = s.leases.find(l => l.unitId === m.unitId && l.status !== 'Ended'); const p = s.persons.find(x => x.id === lease?.personId); message(s, { person: p, template: 'repair_done', vars: { ref: m.ref }, channels: ['SMS'], at }) }
  }
  if (step.to === 'Closed') m.rating = step.rating
  m.status = step.to
  m.history.push({ at, by: quiet ? 'Field team' : u.name, note: step.note || `${step.to}${step.estimate ? `, estimate MWK ${step.estimate.toLocaleString('en-GB')}` : ''}${step.contractor ? `, assigned to ${step.contractor}` : ''}${step.cost ? `, cost MWK ${step.cost.toLocaleString('en-GB')}` : ''}${step.rating ? `, tenant rating ${step.rating}/5` : ''}` })
  if (!quiet) audit(s, `Repair ${step.to.toLowerCase()}`, m.ref, m.history[m.history.length - 1].note, at)
}

// ---------- sales ----------
export function listForSale(s: State, unitId: string, kind: Sale['kind'], listPrice: number, valuation: number, at = now(), quiet = false) {
  if (!quiet) require(s, 'sales', 'list properties for sale')
  const unit = s.units.find(u => u.id === unitId)!
  const sale: Sale = { id: id(s, 'sl'), ref: `SL-${String(next(s, 'sl', 301)).padStart(4, '0')}`, unitId, accNo: '', kind, listPrice, valuation, agreedPrice: 0, depositPct: 20, months: 24, status: 'Listed', listedAt: at }
  s.sales.unshift(sale)
  if (unit.status === 'Vacant') unit.status = 'For sale'
  addDoc(s, { ownerType: 'sale', ownerId: sale.id, name: `Valuation report ${unit.mhcNo}`, category: 'Valuation report', text: `valuation ${unit.mhcNo} ${valuation}`, at })
  if (!quiet) audit(s, 'Listed for sale', sale.ref, `${unit.mhcNo} at MWK ${listPrice.toLocaleString('en-GB')} (valuation ${valuation.toLocaleString('en-GB')})`, at)
  return sale
}
export function saleApply(s: State, saleId: string, personId: string, at = now(), quiet = false) {
  if (!quiet) require(s, 'sales', 'record buyer applications')
  const sale = s.sales.find(x => x.id === saleId)!; const p = s.persons.find(x => x.id === personId)!
  if (p.nrisStatus !== 'Verified') { const r = verifyPerson(s, p, at); if (r.status !== 'Verified') throw new RuleError(`Buyer NRIS check: ${r.reason}`) }
  sale.buyerId = personId; sale.status = 'Application'
  if (!quiet) audit(s, 'Buyer application', sale.ref, `${p.name}, NRIS verified`, at)
}
export function approvePrice(s: State, saleId: string, agreed: number, note: string, at = now(), quiet = false) {
  if (!quiet) require(s, 'salesApprove', 'approve sale prices')
  const sale = s.sales.find(x => x.id === saleId)!
  if (!s.docs.some(d => d.ownerType === 'sale' && d.ownerId === sale.id && d.category === 'Valuation report')) throw new RuleError('Attach a valuation report before approving the price.')
  if (agreed < sale.valuation && !note.trim()) throw new RuleError(`The price is below the valuation of MWK ${sale.valuation.toLocaleString('en-GB')}. Give a reason (e.g. sitting-tenant discount policy).`)
  sale.agreedPrice = agreed; sale.status = 'Price approved'; sale.approvedBy = currentUser(s).name; sale.approvalNote = note
  if (!quiet) audit(s, 'Sale price approved', sale.ref, `MWK ${agreed.toLocaleString('en-GB')}${note ? '. ' + note : ''}`, at)
}
export function signSaleAgreement(s: State, saleId: string, depositPct: number, months: number, at = now(), quiet = false) {
  if (!quiet) require(s, 'sales', 'sign sale agreements')
  const sale = s.sales.find(x => x.id === saleId)!; const unit = s.units.find(u => u.id === sale.unitId)!
  sale.depositPct = depositPct; sale.months = months; sale.accNo = String(next(s, 'sacc', 30001)); sale.status = 'Agreement signed'
  addDoc(s, { ownerType: 'sale', ownerId: sale.id, name: `Sale agreement ${sale.ref} (e-signed)`, category: 'Sale agreement', text: `sale agreement ${sale.ref} ${unit.mhcNo}`, at })
  const dep = Math.round(sale.agreedPrice * depositPct / 100)
  const ref = `SD-${sale.accNo}`
  const jid = post(s, { date: at, ref, source: 'Sale deposit billed', memo: `Sale deposit ${sale.ref}`, lines: [{ account: '1210', debit: dep, credit: 0, estateId: unit.estateId, accNo: sale.accNo }, { account: '4300', debit: 0, credit: dep, estateId: unit.estateId, accNo: sale.accNo }] }, quiet)
  addTxn(s, { accNo: sale.accNo, date: at, type: 'Instalment', description: `Deposit ${depositPct}% of MWK ${sale.agreedPrice.toLocaleString('en-GB')}`, debit: dep, credit: 0, ref, journalId: jid })
  unit.status = 'Sold'
  if (!quiet) { const p = s.persons.find(x => x.id === sale.buyerId); message(s, { person: p, accNo: sale.accNo, template: 'sale_signed', vars: { ref: sale.ref, acc: sale.accNo, deposit: dep.toLocaleString('en-GB') }, channels: ['SMS', 'Email'], at }); audit(s, 'Sale agreement signed', sale.ref, `Account ${sale.accNo}, deposit MWK ${dep}`, at) }
}
function saleAfterPayment(s: State, sale: Sale, at: string) {
  const bal = balance(s, sale.accNo)
  if (sale.status === 'Agreement signed' && bal <= 0) { sale.status = 'Paying instalments'; audit(s, 'Sale deposit paid', sale.ref, 'Instalments start next billing run', at) }
  const billed = s.txns.filter(t => t.accNo === sale.accNo && t.type === 'Instalment').length
  if (sale.status === 'Paying instalments' && bal <= 0 && billed >= sale.months + 1) { sale.status = 'Paid in full'; audit(s, 'Sale paid in full', sale.ref, '', at) }
}
export function payOffSale(s: State, saleId: string) {
  // Early settlement: bill the outstanding principal so the buyer can pay the rest at once
  require(s, 'sales', 'settle sale accounts')
  const sale = s.sales.find(x => x.id === saleId)!; const unit = s.units.find(u => u.id === sale.unitId)!
  const billed = s.txns.filter(t => t.accNo === sale.accNo && t.type === 'Instalment').reduce((a, t) => a + t.debit, 0)
  const rest = sale.agreedPrice - billed
  if (rest > 0) {
    const ref = `SE-${sale.accNo}`
    const jid = post(s, { date: now(), ref, source: 'Sale instalment', memo: `Early settlement ${sale.ref}`, lines: [{ account: '1210', debit: rest, credit: 0, estateId: unit.estateId, accNo: sale.accNo }, { account: '4300', debit: 0, credit: rest, estateId: unit.estateId, accNo: sale.accNo }] })
    addTxn(s, { accNo: sale.accNo, date: now(), type: 'Instalment', description: 'Early settlement of remaining balance', debit: rest, credit: 0, ref, journalId: jid })
    sale.months = s.txns.filter(t => t.accNo === sale.accNo && t.type === 'Instalment').length - 1
  }
  audit(s, 'Early settlement billed', sale.ref, `MWK ${rest}`)
}
export function lodgeTitle(s: State, saleId: string, at = now(), quiet = false) {
  if (!quiet) require(s, 'sales', 'lodge title transfers')
  const sale = s.sales.find(x => x.id === saleId)!; const unit = s.units.find(u => u.id === sale.unitId)!
  if (!quiet && balance(s, sale.accNo) > 0) throw new RuleError('The sale account must be fully paid before title transfer.')
  const r = lmisMock.lodgeTransfer(unit.titleRef, unit.plusCode)
  logInt(s, 'National LMIS / Lands registry', 'Out', `Title transfer lodged for ${unit.titleRef} (${unit.plusCode}): ${r.lmisRef}`, 'OK', r.latencyMs, at)
  sale.titleTransfer = { lodgedAt: at, lmisRef: r.lmisRef, status: 'Registered' }; sale.status = 'Title transferred'
  addDoc(s, { ownerType: 'sale', ownerId: sale.id, name: `Title transfer ${r.lmisRef}`, category: 'Title deed', text: `title transfer ${unit.titleRef} ${r.lmisRef}`, at })
  if (!quiet) audit(s, 'Title transferred', sale.ref, `LMIS ref ${r.lmisRef}`, at)
}

// ---------- reporting helpers ----------
export function glBalances(s: State) {
  const b: Record<string, number> = {}
  for (const j of s.journals) for (const l of j.lines) b[l.account] = (b[l.account] || 0) + l.debit - l.credit
  return b
}
export function subledgerTotals(s: State) {
  let ten = 0, sal = 0
  const accs = new Set(s.txns.map(t => t.accNo))
  for (const a of accs) { const v = balance(s, a); if (isSaleAcc(a)) sal += v; else ten += v }
  return { ten, sal }
}
export function ageing(s: State) {
  const buckets = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 }
  const t = today()
  for (const l of s.leases.filter(x => x.status !== 'Draft')) {
    let bal = balance(s, l.accNo); if (bal <= 0) continue
    const bills = s.txns.filter(x => x.accNo === l.accNo && x.debit > 0).sort((a, b) => b.date.localeCompare(a.date))
    for (const b of bills) {
      if (bal <= 0) break
      const amt = Math.min(bal, b.debit); const age = daysBetween(b.date, t)
      const k = age <= 30 ? '0-30' : age <= 60 ? '31-60' : age <= 90 ? '61-90' : '90+'
      buckets[k] += amt; bal -= amt
    }
    if (bal > 0) buckets['90+'] += bal
  }
  return buckets
}
export const currentPeriod = () => periodOf(new Date())
export const nextBillingPeriod = () => { const d = new Date(); const n = new Date(d.getFullYear(), d.getMonth() + (d.getDate() >= 25 ? 2 : 1), 1); return periodOf(n) }
export const addDaysIso = (iso: string, n: number) => addDays(iso, n)
export const mwkPlain = (n: number) => Math.round(n).toLocaleString('en-GB')
