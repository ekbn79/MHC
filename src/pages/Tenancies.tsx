import { useMemo, useState } from 'react'
import { useStore, open, act } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Badge, Link, Select, Input, Btn } from '../components/ui'
import { mwk, fmtDate } from '../lib/format'

export default function Tenancies() {
  const s = useStore()
  const [q, setQ] = useState(''); const [status, setStatus] = useState('current'); const [estate, setEstate] = useState('all'); const [arrears, setArrears] = useState('all')
  const rows = useMemo(() => s.leases.map(l => ({ l, p: s.persons.find(p => p.id === l.personId)!, u: s.units.find(u => u.id === l.unitId)!, bal: E.balance(s, l.accNo) }))
    .filter(r => (status === 'all' || (status === 'current' ? r.l.status !== 'Ended' : r.l.status === status)) && (estate === 'all' || r.u.estateId === estate)
      && (arrears === 'all' || (arrears === 'arrears' ? r.bal > 0 : arrears === '2m' ? r.bal > r.l.monthlyRent * 2 : r.bal <= 0))
      && (!q || `${r.l.accNo} ${r.p.name} ${r.u.mhcNo} ${r.p.phone}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => a.l.accNo.localeCompare(b.l.accNo)), [s, q, status, estate, arrears])
  const plans = s.leases.filter(l => l.paymentPlan?.status === 'Requested')
  return (
    <>
      <PageHeader title="Tenancies and accounts" sub="Each tenant has one permanent account number, used as the payment reference on every channel. Open an account for the statement, documents and actions." />
      {plans.length > 0 && <Card title="Payment plan requests" className="mb-4">
        <Table head={['Account', 'Tenant', 'Arrears', 'Plan', 'Via', '']}>
          {plans.map(l => <tr key={l.id}><Td><Link onClick={() => open({ type: 'account', id: l.accNo })}>{l.accNo}</Link></Td><Td>{s.persons.find(p => p.id === l.personId)?.name}</Td><Td right>{mwk(E.balance(s, l.accNo))}</Td><Td>{l.paymentPlan!.months} × {mwk(l.paymentPlan!.amount)}</Td><Td>{l.paymentPlan!.channel}</Td><Td><div className="flex gap-2"><Btn size="sm" onClick={() => act(st => E.decidePlan(st, l.id, true), 'Plan approved.')}>Approve</Btn><Btn size="sm" kind="secondary" onClick={() => act(st => E.decidePlan(st, l.id, false), 'Plan rejected.')}>Reject</Btn></div></Td></tr>)}
        </Table>
      </Card>}
      <Card title={`${rows.length} accounts`} actions={<div className="flex flex-wrap gap-2">
        <Input placeholder="Account, name, unit, phone" value={q} onChange={e => setQ(e.target.value)} className="!min-h-8 !py-1 w-52 text-[13px]" />
        <Select value={status} onChange={e => setStatus(e.target.value)} className="!min-h-8 !py-1 w-32 text-[13px]"><option value="current">Current</option><option value="all">All</option>{['Draft', 'Active', 'Notice', 'Ended'].map(x => <option key={x}>{x}</option>)}</Select>
        <Select value={estate} onChange={e => setEstate(e.target.value)} className="!min-h-8 !py-1 w-36 text-[13px]"><option value="all">All estates</option>{s.estates.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</Select>
        <Select value={arrears} onChange={e => setArrears(e.target.value)} className="!min-h-8 !py-1 w-40 text-[13px]"><option value="all">Any balance</option><option value="arrears">In arrears</option><option value="2m">Over 2 months</option><option value="clear">Paid up</option></Select>
      </div>}>
        <Table head={['Account', 'Tenant', 'Unit', 'Rent / month', 'Balance', 'Lease', 'Since', 'NRIS', 'Flags']}>
          {rows.map(({ l, p, u, bal }) => <tr key={l.id} className="hover:bg-slate-50">
            <Td><Link onClick={() => open({ type: 'account', id: l.accNo })}>{l.accNo}</Link></Td><Td>{p.name}<div className="text-xs text-slate-500">{p.phone}</div></Td><Td>{u.mhcNo}</Td><Td right>{mwk(l.monthlyRent)}</Td>
            <Td right className={bal > l.monthlyRent ? 'text-flag font-semibold' : bal > 0 ? 'text-amber-700' : 'text-emerald-700'}>{mwk(bal)}</Td><Td><Badge>{l.status}</Badge></Td><Td>{fmtDate(l.start)}</Td><Td><Badge>{p.nrisStatus}</Badge></Td>
            <Td>{l.arrearsCase && <Badge tone="red">Legal case</Badge>} {l.paymentPlan && <Badge tone="blue">Plan {l.paymentPlan.status.toLowerCase()}</Badge>}</Td></tr>)}
        </Table>
      </Card>
    </>
  )
}
