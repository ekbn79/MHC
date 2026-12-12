// Seeded sample data in MWK. Deterministic, built by running the real business rules over six months
// of history, so every bill, receipt and journal in the demo ties out exactly.
import type { State, Estate, Unit, Person, PayChannel, UnitKind } from '../lib/types'
import { defaultConfig } from './defaults'
import { encodePlusCode } from '../lib/olc'
import { rng, isoDateTime, period as periodOf, now, addMonths, parse } from '../lib/format'
import { mockRegistry } from '../integrations/adapters'
import * as E from '../store/engine'
import { REPAIR_CATEGORIES, CONTRACTORS } from './defaults'

const FIRST_F = ['Chikondi', 'Grace', 'Tiyamike', 'Mphatso', 'Thandiwe', 'Chisomo', 'Esther', 'Agnes', 'Lusungu', 'Tadala', 'Ruth', 'Memory', 'Alinafe', 'Wezi', 'Takondwa', 'Faith', 'Towera', 'Dalitso', 'Mercy', 'Chimwemwe']
const FIRST_M = ['Kondwani', 'Blessings', 'Mavuto', 'Chifundo', 'Limbani', 'Yohane', 'Joseph', 'Peter', 'Gift', 'Mphatso', 'Steve', 'Innocent', 'Hastings', 'Wongani', 'Kumbukani', 'Patrick', 'Daniel', 'Felix', 'Moses', 'Luka']
const LAST = ['Banda', 'Phiri', 'Mwale', 'Chirwa', 'Banda', 'Nkhoma', 'Kachingwe', 'Gondwe', 'Mhango', 'Msiska', 'Kumwenda', 'Tembo', 'Zulu', 'Nyirenda', 'Kalua', 'Chiume', 'Mkandawire', 'Lungu', 'Moyo', 'Kaunda', 'Mbewe', 'Chimwaza', 'Jere', 'Ngwira', 'Kamanga', 'Chisale', 'Makwinja', 'Saidi', 'Bakali', 'Malunga']
const EMPLOYERS = ['Ministry of Health', 'Malawi Police Service', 'ESCOM', 'Lilongwe City Council', 'University of Malawi', 'Self-employed', 'NBM plc', 'Airtel Malawi', 'Ministry of Education', 'Illovo Sugar', 'Press Corporation', 'Malawi Defence Force']

export function seed(): State {
  const r = rng(20261205)
  const s: State = {
    version: 1, seededAt: now(), config: defaultConfig(), estates: [], units: [], persons: [], leases: [], applications: [], txns: [], payments: [], maintenance: [], sales: [], docs: [], messages: [], journals: [], integrationLog: [], audit: [],
    users: [
      { id: 'u0', name: 'MHC-MIS (automated)', role: 'Administrator', office: 'System' },
      { id: 'u1', name: 'Mercy Phiri', role: 'Administrator', office: 'Head office, Blantyre' },
      { id: 'u2', name: 'James Mwale', role: 'Estates officer', office: 'Lilongwe' },
      { id: 'u3', name: 'Esther Chirwa', role: 'Billing officer', office: 'Head office, Blantyre' },
      { id: 'u4', name: 'Peter Nkhoma', role: 'Finance / cashier', office: 'Head office, Blantyre' },
      { id: 'u5', name: 'Agnes Kachali', role: 'Maintenance officer', office: 'Lilongwe' },
      { id: 'u6', name: 'Samuel Moyo', role: 'Sales officer', office: 'Blantyre' },
      { id: 'u7', name: 'Ruth Kalua', role: 'Manager', office: 'Head office, Blantyre' },
    ],
    currentUserId: 'u0', counters: {},
  }
  const cfg = s.config
  const band = (c: string) => cfg.rentBands.find(b => b.code === c)!.monthly

  // ---- estates ----
  const est: [string, string, string, Estate['region'], number, number, string][] = [
    ['LL47', 'Area 47', 'Lilongwe', 'Central', -13.9362, 33.7741, 'Lilongwe'],
    ['LL18', 'Area 18', 'Lilongwe', 'Central', -13.9531, 33.7353, 'Lilongwe'],
    ['BTNM', 'Namiwawa', 'Blantyre', 'Southern', -15.7746, 35.0128, 'Blantyre'],
    ['BTCH', 'Chitawira', 'Blantyre', 'Southern', -15.8092, 35.0224, 'Blantyre'],
    ['ZACN', 'Chinamwali', 'Zomba', 'Southern', -15.3962, 35.3229, 'Zomba'],
    ['MZKT', 'Katoto', 'Mzuzu', 'Northern', -11.4482, 34.0176, 'Mzuzu'],
  ]
  for (const [code, name, city, region, lat, lng, office] of est) s.estates.push({ id: 'e-' + code, code, name, city, region, lat, lng, plusCode: encodePlusCode(lat, lng), office })

  // ---- units ----
  const spec: [string, UnitKind, string, number, number, string[]][] = [
    ['LL47', 'House', 'C', 2, 16, ['A', 'B', 'C', 'D']],
    ['LL47', 'Plot', 'P', 0, 4, ['X']],
    ['LL18', 'House', 'B', 3, 10, ['A', 'B']],
    ['LL18', 'Shop', 'E', 0, 2, ['M']],
    ['BTNM', 'House', 'D', 3, 10, ['A', 'B']],
    ['BTCH', 'Flat', 'F', 2, 12, ['F1', 'F2', 'F3']],
    ['ZACN', 'House', 'A', 2, 8, ['A', 'B']],
    ['MZKT', 'House', 'A', 2, 8, ['A', 'B']],
    ['MZKT', 'Plot', 'P', 0, 6, ['X']],
  ]
  for (const [code, kind, b, beds, n, blocks] of spec) {
    const e = s.estates.find(x => x.code === code)!
    for (let i = 0; i < n; i++) {
      const block = blocks[i % blocks.length]; const number = String(Math.floor(i / blocks.length) * 2 + 10 + (i % 2))
      const lat = e.lat + (r.next() - 0.5) * 0.008, lng = e.lng + (r.next() - 0.5) * 0.008
      const rent = band(b); const valuation = kind === 'Plot' ? r.int(35, 60) * 100000 : Math.round(rent * r.int(140, 190) / 100000) * 100000
      s.units.push({ id: `u-${code}-${kind[0]}${i + 1}`, mhcNo: kind === 'Plot' ? `${code}-P${String(i + 1).padStart(3, '0')}` : `${code}-${block}${number}`, estateId: e.id, block: kind === 'Plot' ? '' : block, number: kind === 'Plot' ? `P${String(i + 1).padStart(3, '0')}` : number, kind, bedrooms: beds, sizeSqm: kind === 'Plot' ? r.int(6, 12) * 100 : kind === 'Shop' ? 60 : beds * 30 + r.int(10, 30), condition: r.pick(['A', 'B', 'B', 'C', 'C', 'D']) as Unit['condition'], rentBand: b, monthlyRent: kind === 'Plot' ? 0 : rent, groundRentYear: kind === 'Plot' ? rent : 0, status: 'Vacant', lat, lng, plusCode: encodePlusCode(lat, lng), titleRef: `${e.city.slice(0, 2).toUpperCase()}/${code}/${1000 + s.units.length}`, valuation })
    }
  }
  // Chikondi Banda's house: House 12, Block C, Area 47
  const bandaUnit = s.units.find(u => u.mhcNo === 'LL47-C12') || s.units.find(u => u.estateId === 'e-LL47' && u.kind === 'House')!
  bandaUnit.block = 'C'; bandaUnit.number = '12'; bandaUnit.mhcNo = 'LL47-C12'

  // ---- people ----
  const usedIds = new Set<string>()
  const makeId = () => { let x = ''; do { x = Array.from({ length: 8 }, () => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[r.int(0, 31)]).join('') } while (usedIds.has(x)); usedIds.add(x); return x }
  const makePerson = (name?: string, gender?: 'F' | 'M'): Person => {
    const g = gender || (r.chance(0.5) ? 'F' : 'M')
    const nm = name || `${r.pick(g === 'F' ? FIRST_F : FIRST_M)} ${r.pick(LAST)}`
    const nid = makeId(); const dob = `${r.int(1965, 2000)}-${String(r.int(1, 12)).padStart(2, '0')}-${String(r.int(1, 28)).padStart(2, '0')}`
    mockRegistry.set(nid, { name: nm, dob })
    const p: Person = { id: 'p' + (s.persons.length + 1), nationalId: nid, name: nm, dob, gender: g, phone: (r.chance(0.55) ? '099' : '088') + String(r.int(1000000, 9999999)), email: r.chance(0.7) ? `${nm.toLowerCase().replace(/[^a-z ]/g, '').replace(' ', '.')}@example.com` : '', language: r.chance(0.3) ? 'ny' : 'en', employer: r.pick(EMPLOYERS), nrisStatus: 'Verified', nrisRef: 'NRB-' + makeId(), nrisCheckedAt: '', pin: '1234' }
    s.persons.push(p); return p
  }
  const banda = makePerson('Chikondi Banda', 'F'); banda.phone = '0999124521'; banda.email = 'c.banda@example.com'; banda.language = 'en'; banda.employer = 'Ministry of Health'
  mockRegistry.set(banda.nationalId, { name: banda.name, dob: banda.dob })

  // ---- dates ----
  const today = new Date()
  const lastBilled = (() => { const d = new Date(today.getFullYear(), today.getMonth() + (today.getDate() >= cfg.billingDay ? 1 : 0), 1); return d })()
  const periods: Date[] = []; for (let i = 5; i >= 0; i--) periods.push(addMonths(lastBilled, -i))
  const windowStart = new Date(periods[0].getFullYear(), periods[0].getMonth() - 1, cfg.billingDay - 1, 8, 0)
  const at = (d: Date, day: number, h = 9, m = 0) => isoDateTime(new Date(d.getFullYear(), d.getMonth(), day, h, m))
  const nowIso = now()

  // ---- units reserved for sales scenarios ----
  const pickVacant = (estate: string, kind: UnitKind) => s.units.find(u => u.estateId === 'e-' + estate && u.kind === kind && u.status === 'Vacant' && u.id !== bandaUnit.id)!
  const saleUnits = { listed: pickVacant('MZKT', 'Plot'), instal: pickVacant('BTCH', 'Flat'), title: pickVacant('ZACN', 'House'), approved: pickVacant('LL18', 'House') }
  Object.values(saleUnits).forEach(u => (u.status = 'Reserved'))

  // ---- leases ----
  type Profile = 'good' | 'average' | 'poor'
  const profile: Record<string, Profile> = {}; const payCh: Record<string, PayChannel> = {}
  const keepVacant = new Set<string>()
  for (const e of ['LL47', 'LL18', 'BTNM', 'MZKT', 'BTCH']) { const v = s.units.filter(u => u.estateId === 'e-' + e && u.kind !== 'Plot' && u.status === 'Vacant' && u.id !== bandaUnit.id).slice(-2); v.forEach(u => keepVacant.add(u.id)) }
  const candidates = [bandaUnit, ...s.units.filter(u => u.id !== bandaUnit.id && u.status === 'Vacant' && !keepVacant.has(u.id))]
  let openingDeposits = 0
  for (const u of candidates) {
    if (u.kind === 'Plot' && r.chance(0.35)) continue
    const p = u === bandaUnit ? banda : makePerson()
    const started = u === bandaUnit ? new Date(today.getFullYear() - 3, 1, 1) : r.chance(0.12) ? new Date(periods[r.int(1, 4)].getFullYear(), periods[r.int(1, 4)].getMonth() - 1, r.int(2, 20)) : new Date(today.getFullYear() - r.int(1, 7), r.int(0, 11), 1)
    const startIso = isoDateTime(started)
    s.currentUserId = 'u0'
    const l = E.createLease(s, { unitId: u.id, personId: p.id, start: startIso, quiet: true, at: startIso, accNo: u === bandaUnit ? '10234' : undefined })
    if (u === bandaUnit) s.counters.acc = 10234
    profile[l.accNo] = u === bandaUnit ? 'good' : r.chance(0.55) ? 'good' : r.chance(0.6) ? 'average' : 'poor'
    payCh[l.accNo] = u === bandaUnit ? 'TNM Mpamba' : (r.pick(['Airtel Money', 'Airtel Money', 'TNM Mpamba', 'TNM Mpamba', 'Bank', 'Cash']) as PayChannel)
    if (started < windowStart) {
      l.signed = true; l.status = 'Active'; u.status = 'Occupied'; openingDeposits += l.deposit
      s.docs.find(d => d.ownerId === l.id)!.name = `Lease agreement ${l.accNo} (signed)`
      if (profile[l.accNo] === 'poor') {
        const amt = l.monthlyRent * r.int(1, 4)
        const ref = `OB-${l.accNo}`
        const jid = E.post(s, { date: isoDateTime(windowStart), ref, source: 'Opening balance', memo: `Arrears brought forward ${l.accNo}`, lines: [{ account: '1200', debit: amt, credit: 0, estateId: u.estateId, accNo: l.accNo }, { account: '3000', debit: 0, credit: amt }] }, true)
        E.addTxn(s, { accNo: l.accNo, date: isoDateTime(windowStart), type: 'Adjustment', description: 'Arrears brought forward from legacy system', debit: amt, credit: 0, ref, journalId: jid })
      }
    } else (l as any)._pendingStart = startIso
  }
  E.post(s, { date: isoDateTime(windowStart), ref: 'OB-DEPOSITS', source: 'Opening balance', memo: 'Tenant deposits held, migrated from legacy system', lines: [{ account: '1100', debit: openingDeposits, credit: 0 }, { account: '2100', debit: 0, credit: openingDeposits }] }, true)

  // ---- sales set-up that predates the window ----
  const buyerT = makePerson(); const saleTitle = E.listForSale(s, saleUnits.title.id, 'House sale', 26000000, 25000000, isoDateTime(new Date(today.getFullYear() - 2, 2, 10)), true)
  E.saleApply(s, saleTitle.id, buyerT.id, saleTitle.listedAt, true); E.approvePrice(s, saleTitle.id, 26000000, '', saleTitle.listedAt, true)
  E.signSaleAgreement(s, saleTitle.id, 100, 1, isoDateTime(new Date(today.getFullYear() - 2, 3, 2)), true)
  E.receivePayment(s, { channel: 'Bank', accNo: saleTitle.accNo, amount: 26000000, txnId: 'FT2' + r.int(100000, 999999), at: isoDateTime(new Date(today.getFullYear() - 2, 3, 20)), quiet: true })
  saleTitle.status = 'Paid in full'; E.lodgeTitle(s, saleTitle.id, isoDateTime(new Date(today.getFullYear() - 2, 4, 15)), true)

  const buyerI = makePerson(); profile['sale'] = 'good'
  const saleInst = E.listForSale(s, saleUnits.instal.id, 'House sale', 21000000, 20500000, isoDateTime(new Date(windowStart.getFullYear(), windowStart.getMonth() - 2, 3)), true)
  E.saleApply(s, saleInst.id, buyerI.id, saleInst.listedAt, true); E.approvePrice(s, saleInst.id, 21000000, '', saleInst.listedAt, true)
  E.signSaleAgreement(s, saleInst.id, 20, 24, isoDateTime(new Date(windowStart.getFullYear(), windowStart.getMonth() - 1, 5)), true)
  E.receivePayment(s, { channel: 'Bank', accNo: saleInst.accNo, amount: 4200000, txnId: 'FT2' + r.int(100000, 999999), at: isoDateTime(new Date(windowStart.getFullYear(), windowStart.getMonth() - 1, 18)), quiet: true })
  saleInst.status = 'Paying instalments'

  // ---- six months of billing and payments ----
  let tick = 0
  for (const p of periods) {
    const billDate = new Date(p.getFullYear(), p.getMonth() - 1, cfg.billingDay, 6, 0)
    // leases that start during the window are signed in the month they begin
    for (const l of s.leases) { const ps = (l as any)._pendingStart as string | undefined; if (ps && parse(ps) <= billDate) { delete (l as any)._pendingStart; E.signLease(s, l.id, ps, true); if (l.deposit > 0) E.receivePayment(s, { channel: payCh[l.accNo], accNo: l.accNo, amount: l.deposit, txnId: `DP${l.accNo}${tick++}`, msisdn: s.persons.find(x => x.id === l.personId)!.phone, at: E.addDaysIso(ps, 2), quiet: true }) } }
    E.runBilling(s, periodOf(p), isoDateTime(billDate), true)
    for (const l of s.leases.filter(x => x.status === 'Active')) {
      const prof = profile[l.accNo]; const bal = E.balance(s, l.accNo)
      if (bal <= 0) continue
      let amt = 0
      if (prof === 'good') amt = r.chance(0.95) ? bal : 0
      else if (prof === 'average') amt = r.chance(0.75) ? l.monthlyRent : r.chance(0.5) ? Math.round(l.monthlyRent / 2 / 1000) * 1000 : 0
      else amt = r.chance(0.4) ? (r.chance(0.5) ? l.monthlyRent : Math.round(l.monthlyRent * 0.4 / 1000) * 1000) : 0
      if (!amt) continue
      const isBanda = l.accNo === '10234'
      const payDay = isBanda ? new Date(p.getFullYear(), p.getMonth(), 3, 11, 42) : new Date(p.getFullYear(), p.getMonth() - 1, cfg.billingDay + r.int(1, prof === 'good' ? 15 : 20), r.int(7, 19), r.int(0, 59))
      if (payDay > today) continue
      const ch = payCh[l.accNo]; const person = s.persons.find(x => x.id === l.personId)!
      const txnId = ch === 'Airtel Money' ? `AM${tick++}${r.int(10000, 99999)}` : ch === 'TNM Mpamba' ? `MP${String(p.getFullYear()).slice(2)}${String(p.getMonth() + 1).padStart(2, '0')}0${payDay.getDate()}.${String(payDay.getHours()).padStart(2, '0')}${String(payDay.getMinutes()).padStart(2, '0')}.${tick++}` : ch === 'Bank' ? `FT${r.int(1000000, 9999999)}` : `CSH${tick++}`
      const recent = (today.getTime() - payDay.getTime()) / 86400000 < 6
      E.receivePayment(s, { channel: ch, accNo: l.accNo, amount: amt, txnId, msisdn: ch === 'Bank' || ch === 'Cash' ? '' : person.phone, at: isoDateTime(payDay), quiet: !recent })
    }
    // sale instalments
    for (const sale of s.sales.filter(x => x.status === 'Paying instalments')) {
      const bal = E.balance(s, sale.accNo); const d = new Date(p.getFullYear(), p.getMonth(), 2, 10, 15)
      if (bal > 0 && d <= today) E.receivePayment(s, { channel: 'Bank', accNo: sale.accNo, amount: bal, txnId: `FT${r.int(1000000, 9999999)}`, at: isoDateTime(d), quiet: true })
    }
    // penalties on the 30th for accounts more than one month behind
    const penDate = new Date(p.getFullYear(), p.getMonth(), 28, 7, 0)
    if (penDate <= today) for (const l of s.leases.filter(x => x.status === 'Active')) {
      const bal = E.balance(s, l.accNo); if (bal <= l.monthlyRent) continue
      const unit = s.units.find(u => u.id === l.unitId)!; const amt = Math.round(bal * cfg.penaltyPct / 100); const ref = `PN-${periodOf(p).replace('-', '')}-${l.accNo}`
      const jid = E.post(s, { date: isoDateTime(penDate), ref, source: 'Penalty raised', memo: `Late payment penalty ${l.accNo}`, lines: [{ account: '1200', debit: amt, credit: 0, estateId: unit.estateId, accNo: l.accNo }, { account: '4200', debit: 0, credit: amt, estateId: unit.estateId, accNo: l.accNo }] }, true)
      E.addTxn(s, { accNo: l.accNo, date: isoDateTime(penDate), type: 'Penalty', description: `Late payment penalty ${cfg.penaltyPct}%`, debit: amt, credit: 0, ref, journalId: jid })
      if (bal > l.monthlyRent * 3 && !l.arrearsCase) { l.arrearsCase = { openedAt: isoDateTime(penDate), stage: 'Demand letter issued' }; E.addDoc(s, { ownerType: 'lease', ownerId: l.id, name: `Demand letter ${l.accNo}`, category: 'Demand letter', text: `demand letter ${l.accNo}`, at: isoDateTime(penDate) }) }
    }
    const endOfMonth = new Date(p.getFullYear(), p.getMonth(), 0, 18, 0)
    if (endOfMonth <= today && today.getTime() - endOfMonth.getTime() > 2 * 86400000) { E.settle(s, 'Airtel Money', isoDateTime(endOfMonth), true); E.settle(s, 'TNM Mpamba', isoDateTime(endOfMonth), true) }
  }
  for (const l of s.leases) if ((l as any)._pendingStart) delete (l as any)._pendingStart

  // recent bill messages for the latest billing run (outbox realism)
  const lastPer = periodOf(periods[periods.length - 1]); const lastBill = isoDateTime(new Date(periods[5].getFullYear(), periods[5].getMonth() - 1, cfg.billingDay, 6, 0))
  for (const l of s.leases.filter(x => x.status === 'Active').slice(0, 25)) {
    const person = s.persons.find(x => x.id === l.personId)!
    E.message(s, { person, accNo: l.accNo, template: 'bill', vars: { month: ['January','February','March','April','May','June','July','August','September','October','November','December'][Number(lastPer.slice(5)) - 1], amount: l.monthlyRent.toLocaleString('en-GB'), acc: l.accNo, due: `${cfg.dueDay} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(lastPer.slice(5)) - 1]}` }, channels: ['SMS'], at: lastBill })
  }

  // ---- open sales ----
  const listed = E.listForSale(s, saleUnits.listed.id, 'Plot sale', 4800000, 4500000, E.addDaysIso(nowIso, -20), true); listed.developmentDeadline = E.addDaysIso(nowIso, 730).slice(0, 10)
  const appr = E.listForSale(s, saleUnits.approved.id, 'House sale', 24500000, 23800000, E.addDaysIso(nowIso, -45), true)
  const buyerA = makePerson(); E.saleApply(s, appr.id, buyerA.id, E.addDaysIso(nowIso, -30), true); E.approvePrice(s, appr.id, 24000000, '', E.addDaysIso(nowIso, -12), true)
  const tpLease = s.leases.find(l => l.status === 'Active' && s.units.find(u => u.id === l.unitId)!.estateId === 'e-BTNM' && profile[l.accNo] === 'good')!
  const tp = E.listForSale(s, tpLease.unitId, 'Tenant-purchase', 30000000, 31500000, E.addDaysIso(nowIso, -9), true)
  E.saleApply(s, tp.id, tpLease.personId, E.addDaysIso(nowIso, -7), true)
  Object.values(saleUnits).forEach(u => { if (u.status === 'Reserved') u.status = 'Vacant' })
  saleUnits.approved.status = 'For sale'; saleUnits.listed.status = 'For sale'

  // ---- suspense and duplicate examples ----
  E.receivePayment(s, { channel: 'Airtel Money', accNo: '10999', amount: 140000, txnId: 'AM' + r.int(100000000, 999999999), msisdn: '0991234567', at: E.addDaysIso(nowIso, -2), payerName: 'G. Phiri' })
  E.receivePayment(s, { channel: 'Bank', accNo: 'RENT NOV H14', amount: 180000, txnId: 'FT' + r.int(1000000, 9999999), at: E.addDaysIso(nowIso, -1), narrative: 'RENT NOV H14 KAMANGA' })
  const lastBanda = s.payments.find(p => p.accNo === '10234' && p.status === 'Matched')
  if (lastBanda) E.receivePayment(s, { channel: lastBanda.channel, accNo: '10234', amount: lastBanda.amount, txnId: lastBanda.txnId, msisdn: lastBanda.msisdn, at: E.addDaysIso(lastBanda.receivedAt, 1) })

  // ---- applications and waiting list ----
  const estates = ['e-LL47', 'e-LL47', 'e-LL47', 'e-LL18', 'e-BTNM', 'e-BTCH', 'e-MZKT', 'e-LL47', 'e-LL18', 'e-BTCH', 'e-ZACN', 'e-LL47', 'e-BTNM', 'e-MZKT', 'e-LL18', 'e-BTCH']
  estates.forEach((estateId, i) => {
    const p = makePerson(); p.nrisStatus = 'Not checked'
    const applied = E.addDaysIso(nowIso, -r.int(10, 540))
    if (i === 14 || i === 15) s.config.nrisOutage = true
    const kind: UnitKind = estateId === 'e-BTCH' ? 'Flat' : 'House'
    E.createApplication(s, { nationalId: p.nationalId, name: p.name, dob: p.dob, gender: p.gender, phone: p.phone, email: p.email, language: p.language, employer: p.employer, estateId, kind, bedrooms: kind === 'Flat' ? 2 : r.pick([2, 3]), incomeBand: r.pick(['Low', 'Low', 'Middle', 'Middle', 'High']), household: r.int(1, 8), employerScheme: r.chance(0.3), channel: r.pick(['Office', 'Web portal', 'Mobile app', 'USSD', 'USSD']), consent: true }, applied, true)
    s.config.nrisOutage = false
  })
  const ghost = { nationalId: 'ZZ9Q8R7T', name: 'Kelvin Mbewe', dob: '1991-03-03' } // not in the register
  E.createApplication(s, { ...ghost, gender: 'M', phone: '0881112223', email: '', language: 'en', employer: 'Self-employed', estateId: 'e-LL47', kind: 'House', bedrooms: 2, incomeBand: 'Low', household: 3, employerScheme: false, channel: 'USSD', consent: true }, E.addDaysIso(nowIso, -3), true)
  E.rescore(s)
  const topBT = E.queue(s).find(a => a.estateId === 'e-BTCH')
  const vacantBT = s.units.find(u => u.estateId === 'e-BTCH' && u.status === 'Vacant')
  if (topBT && vacantBT) { s.currentUserId = 'u1'; E.offerUnit(s, topBT.id, vacantBT.id); s.currentUserId = 'u0' }

  // ---- maintenance ----
  const occ = s.leases.filter(l => l.status === 'Active')
  const descs: Record<string, string> = { 'Plumbing / water': 'Kitchen tap leaking and low water pressure', Electrical: 'Sockets in bedroom not working; breaker trips', 'Roof leak': 'Water coming through ceiling in sitting room when it rains', 'Doors and windows': 'Back door lock broken, cannot secure the house', 'Sewer / drainage': 'Blocked drain behind the house, bad smell', Painting: 'Peeling paint and damp patches in bedrooms', 'Security / burglar bars': 'Burglar bar on front window loose', Other: 'Ceiling board fallen in corridor' }
  const plan: [number, string][] = [[0, 'Closed'], [0, 'Completed'], [1, 'In progress'], [2, 'Approved'], [3, 'Inspected'], [4, 'Reported'], [5, 'Reported'], [6, 'In progress'], [7, 'Closed'], [8, 'Reported'], [9, 'Inspected'], [10, 'Closed'], [11, 'In progress'], [12, 'Reported'], [13, 'Completed'], [14, 'Closed']]
  plan.forEach(([i, target], k) => {
    const l = occ[(i * 3 + 1) % occ.length]; const person = s.persons.find(p => p.id === l.personId)!
    const cat = REPAIR_CATEGORIES[k % REPAIR_CATEGORIES.length]
    const pri = cat === 'Roof leak' || cat === 'Electrical' ? 'Urgent' : cat === 'Doors and windows' ? 'Emergency' : 'Routine'
    const created = E.addDaysIso(nowIso, -r.int(1, target === 'Reported' ? 6 : 60))
    const m = E.createMaintenance(s, { unitId: l.unitId, accNo: l.accNo, category: cat, description: descs[cat], priority: pri as any, channel: r.pick(['Mobile app', 'USSD', 'Call centre', 'Office', 'Inspection'] as const), reportedBy: person.name }, created, true)
    const steps = ['Inspected', 'Approved', 'In progress', 'Completed', 'Closed']
    const est = r.int(4, 70) * 10000
    for (const st of steps) {
      if (steps.indexOf(st) > steps.indexOf(target) || target === 'Reported') break
      E.advanceMaintenance(s, m.id, { to: st as any, estimate: est, contractor: r.pick(CONTRACTORS), cost: Math.round(est * r.int(85, 110) / 100 / 1000) * 1000, rating: r.int(3, 5) }, E.addDaysIso(created, steps.indexOf(st) + 1), true)
    }
  })
  E.createMaintenance(s, { unitId: bandaUnit.id, accNo: '10234', category: 'Plumbing / water', description: 'Geyser not heating water', priority: 'Urgent', channel: 'Mobile app', reportedBy: banda.name }, E.addDaysIso(nowIso, -2), true)

  // ---- documents on estates and units ----
  for (const e of s.estates) E.addDoc(s, { ownerType: 'estate', ownerId: e.id, name: `Site plan ${e.name}, ${e.city}`, category: 'Site plan', text: `site plan ${e.name} ${e.city} survey`, at: isoDateTime(windowStart) })
  for (const u of s.units.slice(0, 30)) E.addDoc(s, { ownerType: 'unit', ownerId: u.id, name: `Condition inspection ${u.mhcNo}`, category: 'Inspection report', text: `inspection ${u.mhcNo} condition ${u.condition}`, at: isoDateTime(windowStart) })

  // ---- integration log and audit: a few system events today ----
  E.logInt(s, 'Accounting (' + cfg.accounting.system + ')', 'Out', 'Daily control totals: MIS sub-ledger equals GL control accounts 1200 and 1210', 'OK', 820, E.addDaysIso(nowIso, 0).slice(0, 10) + 'T05:00')
  E.logInt(s, 'USSD aggregator', 'In', 'Session *455# from 0999124521: balance enquiry', 'OK', 310, E.addDaysIso(nowIso, -1))
  s.audit.sort((a, b) => b.at.localeCompare(a.at)); s.integrationLog.sort((a, b) => b.at.localeCompare(a.at)); s.messages.sort((a, b) => b.sentAt.localeCompare(a.sentAt)); s.journals.sort((a, b) => b.date.localeCompare(a.date))
  s.currentUserId = 'u1'
  return s
}
