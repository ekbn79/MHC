import { useState, type ReactNode } from 'react'
import { useStore, useUi, open, back, closeAll, act } from '../store/store'
import * as E from '../store/engine'
import { Sheet, Card, KV, Badge, Btn, Table, Td, Link, Field, Input, Select, Textarea, Modal, Stat, Note } from './ui'
import { mwk, fmtDate, fmtDateTime, daysBetween, now, today } from '../lib/format'
import type { State, DocRecord, OwnerType, Maintenance } from '../lib/types'
import { CONTRACTORS } from '../data/defaults'
import { Upload, FileText, Image as ImageIcon, MapPin } from 'lucide-react'

export function DrawerHost() {
  const ui = useUi(); const d = ui.drawer
  if (!d) return null
  const onBack = ui.stack.length ? back : undefined
  if (d.type === 'account') return <AccountDrawer accNo={d.id} onBack={onBack} />
  if (d.type === 'unit') return <UnitDrawer id={d.id} onBack={onBack} />
  if (d.type === 'person') return <PersonDrawer id={d.id} onBack={onBack} />
  if (d.type === 'maint') return <MaintDrawer id={d.id} onBack={onBack} />
  if (d.type === 'sale') return <SaleDrawer id={d.id} onBack={onBack} />
  return null
}

export function statement(s: State, accNo: string) {
  let run = 0
  return s.txns.filter(t => t.accNo === accNo).sort((a, b) => a.date.localeCompare(b.date)).map(t => { run += t.debit - t.credit; return { ...t, run } })
}
export function StatementTable({ accNo, limit }: { accNo: string; limit?: number }) {
  const s = useStore(); const rows = statement(s, accNo).reverse().slice(0, limit)
  return (
    <Table head={['Date', 'Description', 'Ref', 'Charge', 'Paid', 'Balance']} empty="No transactions yet.">
      {rows.map(t => <tr key={t.id}><Td className="whitespace-nowrap">{fmtDate(t.date)}</Td><Td>{t.description}</Td><Td className="text-slate-500 text-xs">{t.ref}</Td><Td right>{t.debit ? E.mwkPlain(t.debit) : ''}</Td><Td right className="text-emerald-700">{t.credit ? E.mwkPlain(t.credit) : ''}</Td><Td right className="font-medium">{E.mwkPlain(t.run)}</Td></tr>)}
    </Table>
  )
}

function AccountDrawer({ accNo, onBack }: { accNo: string; onBack?: () => void }) {
  const s = useStore(); const info = E.accountInfo(s, accNo)
  const [modal, setModal] = useState<'' | 'cash' | 'writeoff' | 'moveout' | 'plan'>('')
  if (info.sale) return <SaleDrawer id={info.sale.id} onBack={onBack} />
  const l = info.lease; const p = info.person; const u = info.unit
  if (!l || !p || !u) return <Sheet title={`Account ${accNo}`} onClose={closeAll} onBack={onBack}><p>Account not found.</p></Sheet>
  const bal = E.balance(s, accNo)
  const msgs = s.messages.filter(m => m.accNo === accNo).slice(0, 8)
  return (
    <Sheet title={`${p.name} · account ${accNo}`} sub={E.unitLabel(s, u.id)} onClose={closeAll} onBack={onBack}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Balance due" value={mwk(Math.max(0, bal))} tone={bal > l.monthlyRent ? 'bad' : bal > 0 ? 'warn' : 'good'} sub={bal < 0 ? `Credit ${mwk(-bal)}` : undefined} />
        <Stat label={l.incomeType === 'Rent' ? 'Monthly rent' : 'Ground rent / month'} value={mwk(l.monthlyRent)} />
        <Stat label="Deposit" value={mwk(l.deposit)} />
        <Stat label="Lease" value={<Badge>{l.status}</Badge>} sub={`${fmtDate(l.start)} to ${fmtDate(l.end)}`} />
      </div>
      <Card title="Account actions">
        <div className="flex flex-wrap gap-2">
          {l.status === 'Draft' && <Btn onClick={() => act(st => E.signLease(st, l.id), 'Lease e-signed and activated. Deposit billed and welcome SMS sent.')}>E-sign and activate lease</Btn>}
          <Btn kind="secondary" onClick={() => setModal('cash')}>Record counter payment</Btn>
          {bal > 0 && !l.paymentPlan && <Btn kind="secondary" onClick={() => setModal('plan')}>Set up payment plan</Btn>}
          {l.paymentPlan?.status === 'Requested' && <><Btn kind="secondary" onClick={() => act(st => E.decidePlan(st, l.id, true), 'Payment plan approved; tenant notified by SMS.')}>Approve plan</Btn><Btn kind="secondary" onClick={() => act(st => E.decidePlan(st, l.id, false), 'Payment plan rejected; tenant notified.')}>Reject plan</Btn></>}
          {bal > 0 && <Btn kind="secondary" onClick={() => setModal('writeoff')}>Write off</Btn>}
          <Btn kind="secondary" onClick={() => act(st => E.message(st, { person: p, accNo, template: 'ministatement', vars: { acc: accNo, list: statement(st, accNo).filter(t => t.credit).slice(-3).map(t => `${fmtDate(t.date)} ${t.credit.toLocaleString('en-GB')}`).join('; ') || 'none', balance: Math.max(0, bal).toLocaleString('en-GB') }, channels: ['SMS', 'Email'] }), 'Statement sent by SMS and email.')}>Send statement</Btn>
          {l.status === 'Active' && <Btn kind="secondary" onClick={() => setModal('moveout')}>Move-out and deposit refund</Btn>}
        </div>
        {l.paymentPlan && <div className="mt-3"><Note>Payment plan: {l.paymentPlan.months} payments of {mwk(l.paymentPlan.amount)} on top of rent, requested {fmtDate(l.paymentPlan.requestedAt)} via {l.paymentPlan.channel}. Status: <b>{l.paymentPlan.status}</b>.</Note></div>}
        {l.arrearsCase && <div className="mt-3"><Note tone="warn">Arrears case open since {fmtDate(l.arrearsCase.openedAt)}: {l.arrearsCase.stage}. Demand letter is in the documents below.</Note></div>}
      </Card>
      <div className="grid md:grid-cols-2 gap-4">
        <Card title="Tenant">
          <KV items={[['Name', <Link onClick={() => open({ type: 'person', id: p.id })}>{p.name}</Link>], ['National ID', <span>{p.nationalId} <Badge>{p.nrisStatus}</Badge></span>], ['Phone', p.phone], ['Email', p.email || '—'], ['Language', p.language === 'ny' ? 'Chichewa' : 'English'], ['Employer', p.employer]]} />
        </Card>
        <Card title="Property">
          <KV items={[['Unit', <Link onClick={() => open({ type: 'unit', id: u.id })}>{u.mhcNo}</Link>], ['Address', E.unitLabel(s, u.id)], ['Plus Code', <PlusCode code={u.plusCode} />], ['Type', `${u.kind}${u.bedrooms ? `, ${u.bedrooms} bedrooms` : ''}`], ['Rent band', u.rentBand], ['Income type', l.incomeType]]} />
        </Card>
      </div>
      <Card title="Statement"><StatementTable accNo={accNo} /></Card>
      <Card title="Messages sent">
        {msgs.length ? <ul className="space-y-2">{msgs.map(m => <li key={m.id} className="text-sm"><span className="text-slate-500 text-xs">{fmtDateTime(m.sentAt)} · {m.channel} · {m.template}</span><div>{m.body}</div></li>)}</ul> : <p className="text-sm text-slate-500">No messages yet.</p>}
      </Card>
      <DocPanel ownerType="lease" ownerId={l.id} title="Lease documents" />
      {modal === 'cash' && <CashModal accNo={accNo} onClose={() => setModal('')} />}
      {modal === 'writeoff' && <WriteOffModal accNo={accNo} max={bal} onClose={() => setModal('')} />}
      {modal === 'moveout' && <MoveOutModal leaseId={l.id} onClose={() => setModal('')} />}
      {modal === 'plan' && <PlanModal leaseId={l.id} onClose={() => setModal('')} />}
    </Sheet>
  )
}

function CashModal({ accNo, onClose }: { accNo: string; onClose: () => void }) {
  const s = useStore(); const [amt, setAmt] = useState(String(Math.max(0, E.balance(s, accNo)) || ''))
  const [ch, setCh] = useState<'Cash' | 'Bank'>('Cash')
  return <Modal title={`Counter payment for ${accNo}`} onClose={onClose} footer={<><Btn kind="secondary" onClick={onClose}>Cancel</Btn><Btn onClick={() => { const r = act(st => { E.require(st, 'receipt', 'receipt payments'); return E.receivePayment(st, { channel: ch, accNo, amount: Number(amt), txnId: (ch === 'Cash' ? 'CSH' : 'CHQ') + Date.now().toString().slice(-7) }) }, r => `Receipt ${r.receiptNo} issued and posted to the ledger.`); if (r) onClose() }}>Issue receipt</Btn></>}>
    <div className="grid gap-3">
      <Field label="Amount (MWK)"><Input inputMode="numeric" value={amt} onChange={e => setAmt(e.target.value.replace(/[^0-9]/g, ''))} /></Field>
      <Field label="Method"><Select value={ch} onChange={e => setCh(e.target.value as 'Cash')}><option>Cash</option><option value="Bank">Cheque / bank deposit slip</option></Select></Field>
      <Note>Counter receipts need the Finance / cashier role. A billing officer cannot receipt (separation of duties).</Note>
    </div>
  </Modal>
}
function WriteOffModal({ accNo, max, onClose }: { accNo: string; max: number; onClose: () => void }) {
  const [amt, setAmt] = useState(String(max)); const [reason, setReason] = useState('')
  return <Modal title={`Write off arrears on ${accNo}`} onClose={onClose} footer={<><Btn kind="secondary" onClick={onClose}>Cancel</Btn><Btn kind="danger" onClick={() => { if (!reason.trim()) return act(() => { throw new E.RuleError('Give a reason for the write-off.') }); const r = act(st => E.writeOff(st, accNo, Number(amt), reason), 'Write-off approved and posted (Dr bad debt, Cr receivables).'); if (r !== undefined) onClose() }}>Approve write-off</Btn></>}>
    <div className="grid gap-3"><Field label="Amount (MWK)"><Input value={amt} onChange={e => setAmt(e.target.value.replace(/[^0-9]/g, ''))} /></Field><Field label="Reason"><Textarea rows={2} value={reason} onChange={e => setReason(e.target.value)} /></Field><Note>Only a Manager can approve write-offs.</Note></div>
  </Modal>
}
function MoveOutModal({ leaseId, onClose }: { leaseId: string; onClose: () => void }) {
  const [dmg, setDmg] = useState('0'); const [ch, setCh] = useState('TNM Mpamba')
  return <Modal title="Move-out inspection and deposit refund" onClose={onClose} footer={<><Btn kind="secondary" onClick={onClose}>Cancel</Btn><Btn onClick={() => { const r = act(st => E.moveOut(st, leaseId, Number(dmg), ch), r => `Lease ended. Deposit applied ${mwk(r.applied)}, refund ${mwk(r.refund)}.`); if (r) onClose() }}>End lease</Btn></>}>
    <div className="grid gap-3"><Field label="Damage cost from inspection (MWK)"><Input value={dmg} onChange={e => setDmg(e.target.value.replace(/[^0-9]/g, ''))} /></Field><Field label="Refund to"><Select value={ch} onChange={e => setCh(e.target.value)}><option>TNM Mpamba</option><option>Airtel Money</option><option>Bank transfer</option></Select></Field><Note>The deposit first clears any balance and damage; the rest is refunded. The unit returns to Vacant for the next allocation.</Note></div>
  </Modal>
}
function PlanModal({ leaseId, onClose }: { leaseId: string; onClose: () => void }) {
  const [m, setM] = useState('3')
  return <Modal title="Payment plan" onClose={onClose} footer={<><Btn kind="secondary" onClick={onClose}>Cancel</Btn><Btn onClick={() => { const r = act(st => E.requestPlan(st, leaseId, Number(m), 'Office'), 'Plan requested. Approve it under account actions or on the Billing screen.'); if (r) onClose() }}>Create request</Btn></>}>
    <Field label="Spread arrears over"><Select value={m} onChange={e => setM(e.target.value)}><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option></Select></Field>
  </Modal>
}

export function PlusCode({ code }: { code: string }) {
  return <a href={`https://plus.codes/${encodeURIComponent(code)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline font-mono text-[13px]"><MapPin size={13} />{code}</a>
}

function UnitDrawer({ id, onBack }: { id: string; onBack?: () => void }) {
  const s = useStore(); const u = s.units.find(x => x.id === id)!; const e = s.estates.find(x => x.id === u.estateId)!
  const leases = s.leases.filter(l => l.unitId === id); const maint = s.maintenance.filter(m => m.unitId === id); const sales = s.sales.filter(x => x.unitId === id)
  const repairCost = maint.reduce((a, m) => a + m.actualCost, 0)
  return (
    <Sheet title={`${u.mhcNo} · ${u.kind}`} sub={E.unitLabel(s, id)} onClose={closeAll} onBack={onBack}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Status" value={<Badge>{u.status}</Badge>} />
        <Stat label={u.kind === 'Plot' ? 'Ground rent / year' : 'Monthly rent'} value={mwk(u.kind === 'Plot' ? u.groundRentYear : u.monthlyRent)} />
        <Stat label="Valuation" value={mwk(u.valuation)} />
        <Stat label="Repair spend" value={mwk(repairCost)} sub={`${maint.length} requests`} />
      </div>
      <Card title="Property record">
        <KV items={[['MHC number', u.mhcNo], ['Estate', `${e.name}, ${e.city} (${e.region} region)`], ['Plus Code', <PlusCode code={u.plusCode} />], ['Coordinates', `${u.lat.toFixed(5)}, ${u.lng.toFixed(5)}`], ['Type and size', `${u.kind}${u.bedrooms ? `, ${u.bedrooms} bedrooms` : ''}, ${u.sizeSqm} m²`], ['Condition grade', u.condition], ['Rent band', `${u.rentBand}: ${s.config.rentBands.find(b => b.code === u.rentBand)?.label}`], ['Title / lease ref', u.titleRef]]} />
      </Card>
      <Card title="Tenancy history">
        <Table head={['Account', 'Tenant', 'From', 'To', 'Status']} empty="Never let.">
          {leases.map(l => <tr key={l.id}><Td><Link onClick={() => open({ type: 'account', id: l.accNo })}>{l.accNo}</Link></Td><Td>{s.persons.find(p => p.id === l.personId)?.name}</Td><Td>{fmtDate(l.start)}</Td><Td>{fmtDate(l.end)}</Td><Td><Badge>{l.status}</Badge></Td></tr>)}
        </Table>
      </Card>
      <Card title="Repairs and inspections">
        <Table head={['Ref', 'Category', 'Reported', 'Status', 'Cost']} empty="No repairs recorded.">
          {maint.map(m => <tr key={m.id}><Td><Link onClick={() => open({ type: 'maint', id: m.id })}>{m.ref}</Link></Td><Td>{m.category}</Td><Td>{fmtDate(m.createdAt)}</Td><Td><Badge>{m.status}</Badge></Td><Td right>{m.actualCost ? E.mwkPlain(m.actualCost) : ''}</Td></tr>)}
        </Table>
      </Card>
      {sales.length > 0 && <Card title="Sales"><ul className="text-sm space-y-1">{sales.map(x => <li key={x.id}><Link onClick={() => open({ type: 'sale', id: x.id })}>{x.ref}</Link> · {x.kind} · <Badge>{x.status}</Badge></li>)}</ul></Card>}
      <DocPanel ownerType="unit" ownerId={u.id} title="Unit documents and photos" />
    </Sheet>
  )
}

function PersonDrawer({ id, onBack }: { id: string; onBack?: () => void }) {
  const s = useStore(); const p = s.persons.find(x => x.id === id)!
  const leases = s.leases.filter(l => l.personId === id); const apps = s.applications.filter(a => a.personId === id); const sales = s.sales.filter(x => x.buyerId === id)
  return (
    <Sheet title={p.name} sub={`National ID ${p.nationalId}`} onClose={closeAll} onBack={onBack}>
      <Card title="Identity" actions={<Btn size="sm" kind="secondary" onClick={() => act(st => E.verifyPerson(st, st.persons.find(x => x.id === id)!), r => `NRIS: ${r.status}. ${r.reason}`)}>Re-verify with NRIS</Btn>}>
        <KV items={[['National ID', p.nationalId], ['NRIS status', <Badge>{p.nrisStatus}</Badge>], ['NRIS reference', p.nrisRef || '—'], ['Last checked', fmtDateTime(p.nrisCheckedAt) || '—'], ['Date of birth', fmtDate(p.dob)], ['Phone', p.phone], ['Email', p.email || '—'], ['Employer', p.employer], ['Message language', p.language === 'ny' ? 'Chichewa' : 'English']]} />
        <p className="text-xs text-slate-500 mt-3">Data minimisation: MHC stores the ID number, result, date and reference only, not the NRIS record.</p>
      </Card>
      <Card title="Accounts and applications">
        <ul className="text-sm space-y-1.5">
          {leases.map(l => <li key={l.id}>Tenancy <Link onClick={() => open({ type: 'account', id: l.accNo })}>{l.accNo}</Link> · {s.units.find(u => u.id === l.unitId)?.mhcNo} · <Badge>{l.status}</Badge></li>)}
          {apps.map(a => <li key={a.id}>Application {a.ref} · {s.estates.find(e => e.id === a.estateId)?.name} · <Badge>{a.status}</Badge>{a.status === 'Waiting' && ` · position ${E.queuePosition(s, a.id)}`}</li>)}
          {sales.map(x => <li key={x.id}>Purchase <Link onClick={() => open({ type: 'sale', id: x.id })}>{x.ref}</Link> · <Badge>{x.status}</Badge></li>)}
          {!leases.length && !apps.length && !sales.length && <li className="text-slate-500">None.</li>}
        </ul>
      </Card>
      <DocPanel ownerType="person" ownerId={p.id} title="Personal documents" />
    </Sheet>
  )
}

const NEXT: Record<string, Maintenance['status'] | ''> = { Reported: 'Inspected', Inspected: 'Approved', Approved: 'In progress', 'In progress': 'Completed', Completed: 'Closed', Closed: '' }
function MaintDrawer({ id, onBack }: { id: string; onBack?: () => void }) {
  const s = useStore(); const m = s.maintenance.find(x => x.id === id)!
  const [est, setEst] = useState(''); const [con, setCon] = useState(CONTRACTORS[0]); const [cost, setCost] = useState(''); const [rating, setRating] = useState('5'); const [note, setNote] = useState('')
  const nx = NEXT[m.status]; const overdue = m.status !== 'Closed' && m.status !== 'Completed' && now() > m.slaDue
  const go = () => act(st => E.advanceMaintenance(st, id, { to: nx as Maintenance['status'], estimate: Number(est), contractor: con, cost: Number(cost), rating: Number(rating), note: note || undefined }), `${m.ref} moved to ${nx}.`)
  return (
    <Sheet title={`${m.ref} · ${m.category}`} sub={E.unitLabel(s, m.unitId)} onClose={closeAll} onBack={onBack}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Status" value={<Badge>{m.status}</Badge>} />
        <Stat label="Priority" value={<Badge>{m.priority}</Badge>} />
        <Stat label="Target date" value={fmtDate(m.slaDue)} tone={overdue ? 'bad' : 'default'} sub={overdue ? 'Past service level' : `${s.config.sla[m.priority]} h service level`} />
        <Stat label="Estimate / cost" value={m.actualCost ? mwk(m.actualCost) : m.estimate ? mwk(m.estimate) : '—'} />
      </div>
      <Card title="Request">
        <KV items={[['Unit', <Link onClick={() => open({ type: 'unit', id: m.unitId })}>{s.units.find(u => u.id === m.unitId)?.mhcNo}</Link>], ['Reported by', `${m.reportedBy} via ${m.channel}`], ['Account', m.accNo ? <Link onClick={() => open({ type: 'account', id: m.accNo! })}>{m.accNo}</Link> : '—'], ['Description', m.description], ['Contractor', m.contractor || '—'], ['Approved by', m.approvedBy || '—'], ['Tenant rating', m.rating ? `${m.rating} / 5` : '—']]} />
      </Card>
      {nx && <Card title={`Next step: ${nx}`}>
        <div className="grid sm:grid-cols-2 gap-3">
          {nx === 'Inspected' && <Field label="Inspection estimate (MWK)" hint={`Over ${mwk(s.config.maintenanceApprovalLimit)} needs a Manager to approve.`}><Input value={est} onChange={e => setEst(e.target.value.replace(/[^0-9]/g, ''))} /></Field>}
          {nx === 'In progress' && <Field label="Assign to"><Select value={con} onChange={e => setCon(e.target.value)}>{CONTRACTORS.map(c => <option key={c}>{c}</option>)}</Select></Field>}
          {nx === 'Completed' && <Field label="Actual cost (MWK)" hint="Posts Dr Repairs and maintenance / Cr Accounts payable."><Input value={cost} onChange={e => setCost(e.target.value.replace(/[^0-9]/g, ''))} /></Field>}
          {nx === 'Closed' && <Field label="Tenant confirmation and rating"><Select value={rating} onChange={e => setRating(e.target.value)}>{[5, 4, 3, 2, 1].map(r => <option key={r} value={r}>{r} / 5</option>)}</Select></Field>}
          <Field label="Note (optional)"><Input value={note} onChange={e => setNote(e.target.value)} /></Field>
        </div>
        <div className="mt-3"><Btn onClick={go}>Mark as {nx.toLowerCase()}</Btn></div>
      </Card>}
      <Card title="History">
        <ol className="relative border-l border-slate-200 ml-2 space-y-3">{m.history.map((h, i) => <li key={i} className="ml-4"><span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-brand-500" /><div className="text-xs text-slate-500">{fmtDateTime(h.at)} · {h.by}</div><div className="text-sm">{h.note}</div></li>)}</ol>
      </Card>
      <DocPanel ownerType="maintenance" ownerId={m.id} title="Photos and estimates" />
    </Sheet>
  )
}

export function SaleDrawer({ id, onBack }: { id: string; onBack?: () => void }) {
  const s = useStore(); const x = s.sales.find(y => y.id === id)!; const u = s.units.find(y => y.id === x.unitId)!
  const buyer = s.persons.find(p => p.id === x.buyerId)
  const [buyerId, setBuyerId] = useState(''); const [price, setPrice] = useState(String(x.listPrice)); const [note, setNote] = useState(''); const [dep, setDep] = useState('20'); const [months, setMonths] = useState('24')
  const bal = x.accNo ? E.balance(s, x.accNo) : 0
  const candidates = s.persons.filter(p => p.nrisStatus !== 'Failed').sort((a, b) => a.name.localeCompare(b.name))
  const steps = ['Listed', 'Application', 'Price approved', 'Agreement signed', 'Paying instalments', 'Paid in full', 'Title transferred']
  return (
    <Sheet title={`${x.ref} · ${x.kind}`} sub={E.unitLabel(s, u.id)} onClose={closeAll} onBack={onBack}>
      <ol className="flex flex-wrap gap-1.5">{steps.map((st, i) => <li key={st} className={`text-xs px-2 py-1 rounded-full ${steps.indexOf(x.status) >= i ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'}`}>{st}</li>)}</ol>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="List price" value={mwk(x.listPrice)} />
        <Stat label="Valuation" value={mwk(x.valuation)} />
        <Stat label="Agreed price" value={x.agreedPrice ? mwk(x.agreedPrice) : '—'} tone={x.agreedPrice && x.agreedPrice < x.valuation ? 'warn' : 'default'} />
        <Stat label="Sale account balance" value={x.accNo ? mwk(Math.max(0, bal)) : '—'} sub={x.accNo ? `Account ${x.accNo}` : undefined} />
      </div>
      <Card title="Sale record">
        <KV items={[['Property', <Link onClick={() => open({ type: 'unit', id: u.id })}>{u.mhcNo}</Link>], ['Plus Code', <PlusCode code={u.plusCode} />], ['Title ref', u.titleRef], ['Buyer', buyer ? <Link onClick={() => open({ type: 'person', id: buyer.id })}>{buyer.name} ({buyer.nrisStatus})</Link> : '—'], ['Price approval', x.approvedBy ? `${x.approvedBy}${x.approvalNote ? ': ' + x.approvalNote : ''}` : '—'], ['Terms', x.accNo ? `${x.depositPct}% deposit, ${x.months} monthly instalments of ${mwk(E.instalmentAmount(x))}` : '—'], ['Title transfer', x.titleTransfer ? `${x.titleTransfer.lmisRef}, ${x.titleTransfer.status} ${fmtDate(x.titleTransfer.lodgedAt)}` : '—'], ...(x.developmentDeadline ? [['Development deadline', fmtDate(x.developmentDeadline)] as [string, ReactNode]] : [])]} />
      </Card>
      <Card title="Next step">
        {x.status === 'Listed' && <div className="grid sm:grid-cols-[minmax(0,1fr)_auto] gap-2 items-end"><Field label="Buyer (NRIS check runs on save)"><Select value={buyerId} onChange={e => setBuyerId(e.target.value)}><option value="">Choose a person…</option>{candidates.map(p => <option key={p.id} value={p.id}>{p.name} · {p.nationalId}</option>)}</Select></Field><Btn disabled={!buyerId} onClick={() => act(st => E.saleApply(st, id, buyerId), 'Buyer verified with NRIS and recorded.')}>Record buyer</Btn></div>}
        {x.status === 'Application' && <div className="grid sm:grid-cols-2 gap-3"><Field label="Agreed price (MWK)" hint={`Valuation ${mwk(x.valuation)}. A lower price needs a reason.`}><Input value={price} onChange={e => setPrice(e.target.value.replace(/[^0-9]/g, ''))} /></Field><Field label="Approval note"><Input value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. sitting-tenant discount per policy" /></Field><div><Btn onClick={() => act(st => E.approvePrice(st, id, Number(price), note), 'Price approved.')}>Approve price (Manager)</Btn></div></div>}
        {x.status === 'Price approved' && <div className="grid sm:grid-cols-3 gap-3 items-end"><Field label="Deposit %"><Input value={dep} onChange={e => setDep(e.target.value.replace(/[^0-9]/g, ''))} /></Field><Field label="Instalments (months)"><Input value={months} onChange={e => setMonths(e.target.value.replace(/[^0-9]/g, ''))} /></Field><Btn onClick={() => act(st => E.signSaleAgreement(st, id, Number(dep), Number(months)), 'Agreement e-signed. Sale account opened and deposit billed.')}>E-sign sale agreement</Btn></div>}
        {x.status === 'Agreement signed' && <Note>Waiting for the deposit of {mwk(bal)} on sale account {x.accNo}. The buyer pays with the account number on Airtel Money, Mpamba or bank. Try it on the Payments screen.</Note>}
        {x.status === 'Paying instalments' && <div className="flex flex-wrap gap-2 items-center"><span className="text-sm text-slate-600">Instalments are raised by each monthly billing run.</span><Btn kind="secondary" onClick={() => act(st => E.payOffSale(st, id), 'Remaining balance billed for early settlement.')}>Bill early settlement</Btn></div>}
        {x.status === 'Paid in full' && <Btn onClick={() => act(st => E.lodgeTitle(st, id), 'Title transfer lodged with the Lands registry through the national LMIS.')}>Lodge title transfer with LMIS</Btn>}
        {x.status === 'Title transferred' && <p className="text-sm text-emerald-700">Complete. Title registered to the buyer.</p>}
      </Card>
      {x.accNo && <Card title={`Sale account ${x.accNo} statement`}><StatementTable accNo={x.accNo} /></Card>}
      <DocPanel ownerType="sale" ownerId={x.id} title="Sale documents" />
    </Sheet>
  )
}

// ---------- embedded document management ----------
export function DocPanel({ ownerType, ownerId, title = 'Documents' }: { ownerType: OwnerType; ownerId: string; title?: string }) {
  const s = useStore(); const docs = s.docs.filter(d => d.ownerType === ownerType && d.ownerId === ownerId)
  const [view, setView] = useState<DocRecord | null>(null)
  const [cat, setCat] = useState('Photo')
  const upload = (f: File | undefined) => {
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => act(st => E.addDoc(st, { ownerType, ownerId, name: f.name, category: cat, mime: f.type || 'application/octet-stream', size: f.size, dataUrl: f.size < 400_000 ? String(reader.result) : undefined, text: `${f.name} ${cat}` }), `${f.name} filed to this record.`)
    reader.readAsDataURL(f)
  }
  return (
    <Card title={title} actions={<div className="flex gap-2 items-center"><Select aria-label="Document category" value={cat} onChange={e => setCat(e.target.value)} className="!min-h-8 !py-1 text-[13px] w-40">{['Photo', 'Scanned letter', 'ID copy', 'Lease agreement', 'Inspection report', 'Valuation report', 'Invoice / quotation', 'Other'].map(c => <option key={c}>{c}</option>)}</Select><label className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium bg-white ring-1 ring-inset ring-slate-300 hover:bg-slate-50 cursor-pointer"><Upload size={14} />Upload<input type="file" className="sr-only" onChange={e => { upload(e.target.files?.[0]); e.target.value = '' }} /></label></div>}>
      {docs.length ? <ul className="divide-y divide-slate-100">{docs.map(d => (
        <li key={d.id} className="flex items-center gap-3 py-2">
          {d.mime.startsWith('image') ? <ImageIcon size={18} className="text-slate-400 shrink-0" /> : <FileText size={18} className="text-slate-400 shrink-0" />}
          <div className="min-w-0 flex-1"><button className="text-sm font-medium text-brand-700 hover:underline text-left" onClick={() => setView(d)}>{d.name}</button><div className="text-xs text-slate-500">{d.category} · v{d.version} · {fmtDateTime(d.uploadedAt)} · {d.uploadedBy}{d.legalHold ? ' · legal hold' : ''}</div></div>
        </li>))}</ul> : <p className="text-sm text-slate-500">No documents yet. Upload a scan or photo, or let the system file generated letters here.</p>}
      {view && <DocViewer doc={view} onClose={() => setView(null)} />}
    </Card>
  )
}

export function DocViewer({ doc, onClose }: { doc: DocRecord; onClose: () => void }) {
  const s = useStore(); const d = s.docs.find(x => x.id === doc.id) || doc
  return (
    <Modal wide title={d.name} onClose={onClose} footer={<><Btn kind="secondary" onClick={() => act(st => { const x = st.docs.find(y => y.id === d.id)!; x.legalHold = !x.legalHold; E.audit(st, x.legalHold ? 'Legal hold set' : 'Legal hold released', x.name, '') }, d.legalHold ? 'Legal hold released.' : 'Legal hold set: the document cannot be deleted or expire.')}>{d.legalHold ? 'Release legal hold' : 'Place legal hold'}</Btn><Btn onClick={onClose}>Close</Btn></>}>
      <div className="text-xs text-slate-500 mb-3">{d.category} · version {d.version} · retention: {d.retention} · filed {fmtDateTime(d.uploadedAt)} by {d.uploadedBy}. Every view is logged in the audit trail.</div>
      <Viewed id={d.id} name={d.name} />
      {d.dataUrl && d.mime.startsWith('image') ? <img src={d.dataUrl} alt={d.name} className="max-h-[60vh] mx-auto rounded-lg" /> : d.dataUrl || (d.size > 400_000 && !d.html && d.mime !== 'text/html') ? <Note>Stored file: {d.mime}, {Math.round(d.size / 1024)} KB. Preview is available for images and generated documents in the prototype.</Note> : <GeneratedDoc doc={d} />}
    </Modal>
  )
}
let lastViewed = ''
function Viewed({ id, name }: { id: string; name: string }) {
  if (lastViewed !== id) { lastViewed = id; setTimeout(() => act(st => E.audit(st, 'Document viewed', name, '')), 0) }
  return null
}

function Letter({ children, title }: { children: ReactNode; title: string }) {
  return <div className="border border-slate-200 rounded-lg p-6 bg-white text-[14px] leading-relaxed">
    <div className="flex items-start justify-between border-b-2 border-flag pb-3 mb-4"><div><div className="font-bold text-lg">Malawi Housing Corporation</div><div className="text-xs text-slate-500">P.O. Box 414, Blantyre · tenants@mhc.mw · USSD *455#</div></div><div className="text-right text-xs text-slate-500">{fmtDate(today())}</div></div>
    <h3 className="font-bold text-base mb-3">{title}</h3>{children}</div>
}
function GeneratedDoc({ doc }: { doc: DocRecord }) {
  const s = useStore()
  const lease = doc.ownerType === 'lease' ? s.leases.find(l => l.id === doc.ownerId) : undefined
  const sale = doc.ownerType === 'sale' ? s.sales.find(x => x.id === doc.ownerId) : undefined
  const person = s.persons.find(p => p.id === (lease?.personId || sale?.buyerId || (doc.ownerType === 'person' ? doc.ownerId : s.applications.find(a => a.id === doc.ownerId)?.personId)))
  const unitId = lease?.unitId || sale?.unitId || (doc.ownerType === 'unit' ? doc.ownerId : undefined)
  const unit = s.units.find(u => u.id === unitId)
  if (doc.category === 'Lease agreement' && lease && person && unit) return <Letter title={`Tenancy agreement · account ${lease.accNo}`}>
    <p>This agreement is made between the <b>Malawi Housing Corporation</b> (the Landlord) and <b>{person.name}</b>, national ID {person.nationalId} (the Tenant), for {E.unitLabel(s, unit.id)}, MHC number {unit.mhcNo}, Plus Code {unit.plusCode}.</p>
    <ol className="list-decimal ml-5 mt-3 space-y-1"><li>Term: {fmtDate(lease.start)} to {fmtDate(lease.end)}, renewable.</li><li>{lease.incomeType}: {mwk(lease.monthlyRent)} per month, billed on the {s.config.billingDay}th and due by the {s.config.dueDay}th, paid with account number {lease.accNo}.</li><li>Deposit: {mwk(lease.deposit)}, refundable after the move-out inspection.</li><li>A late penalty of {s.config.penaltyPct}% of the overdue balance applies from day 30.</li><li>Sub-letting is not allowed. MHC may carry out occupancy checks.</li></ol>
    <p className="mt-4 text-sm">{lease.signed ? <>Electronically signed by the Tenant via one-time PIN · Signed for MHC by the Estates officer.</> : <i>Draft awaiting e-signature.</i>}</p></Letter>
  if (doc.category === 'Receipt') { const pay = s.payments.find(p => doc.name.endsWith(p.receiptNo)); if (pay) return <Letter title={`Official receipt ${pay.receiptNo}`}><KV items={[['Received from', pay.payerName || person?.name || ''], ['Account', pay.accNo], ['Amount', mwk(pay.amount)], ['Channel', pay.channel], ['Transaction ID', pay.txnId], ['Date', fmtDateTime(pay.receivedAt)], ['Balance after payment', mwk(Math.max(0, E.balance(s, pay.accNo)))]]} /><p className="mt-3 text-xs text-slate-500">Posted to the accounting revenue module in real time. Journal {s.journals.find(j => j.id === pay.journalId)?.glRef}.</p></Letter> }
  if (doc.category === 'Demand letter' && lease && person) return <Letter title={`Demand for payment · account ${lease.accNo}`}><p>Dear {person.name},</p><p className="mt-2">Our records show that your account {lease.accNo} for {E.unitLabel(s, lease.unitId)} has an outstanding balance of <b>{mwk(Math.max(0, E.balance(s, lease.accNo)))}</b>. You are required to pay this amount within 14 days or agree a payment plan with your estates office. If you do not, MHC may begin legal action to recover the debt and possession of the property.</p><p className="mt-3">Pay with account number {lease.accNo} on Airtel Money (merchant {s.config.merchant.airtel}) or TNM Mpamba (merchant {s.config.merchant.mpamba}), or dial {s.config.ussdCode}.</p><p className="mt-4">Estates and Legal Department</p></Letter>
  if (doc.category === 'NRIS consent' && person) return <Letter title="Consent to national ID verification"><p>I, <b>{person.name}</b>, national ID {person.nationalId}, agree that MHC may verify my identity with the National Registration Bureau (NRIS). MHC will keep only my ID number and the result of the check, as the Data Protection Act 2024 requires.</p><p className="mt-3 text-sm">Consent given electronically on {fmtDateTime(doc.uploadedAt)}.</p></Letter>
  if (doc.category === 'Valuation report' && sale && unit) return <Letter title={`Valuation report · ${unit.mhcNo}`}><KV items={[['Property', E.unitLabel(s, unit.id)], ['Plus Code', unit.plusCode], ['Title ref', unit.titleRef], ['Size', `${unit.sizeSqm} m²`], ['Condition grade', unit.condition], ['Market value', mwk(sale.valuation)]]} /><p className="mt-3 text-sm">Prepared by MHC Valuation Unit. Sale prices below this value need a written reason and Manager approval.</p></Letter>
  if (doc.category === 'Sale agreement' && sale && person && unit) return <Letter title={`Sale agreement ${sale.ref}`}><p>MHC agrees to sell {E.unitLabel(s, unit.id)} (title {unit.titleRef}) to <b>{person.name}</b>, national ID {person.nationalId}, for {mwk(sale.agreedPrice)}: {sale.depositPct}% deposit and {sale.months} monthly instalments of {mwk(E.instalmentAmount(sale))}, paid to sale account {sale.accNo}. Title passes when the account is paid in full.</p><p className="mt-3 text-sm">Electronically signed by both parties.</p></Letter>
  if (doc.category === 'Title deed' && sale && unit) return <Letter title="Title transfer lodged"><p>Transfer of {unit.titleRef} ({unit.plusCode}) to {person?.name} lodged with the Lands registry through the national LMIS. Reference {sale.titleTransfer?.lmisRef}.</p></Letter>
  return <Letter title={doc.name}><p className="text-slate-600">{doc.category}. {doc.text}</p><p className="mt-3 text-xs text-slate-500">In production this is the scanned original, full-text indexed.</p></Letter>
}
