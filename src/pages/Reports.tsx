import { useMemo, useState } from 'react'
import { useStore, open } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Link, Tabs, CopyBtn, Badge, Stat } from '../components/ui'
import { mwk, mwkShort, fmtDate, fmtDateTime, csv, daysBetween, today, parse, periodLabel } from '../lib/format'

export default function Reports() {
  const [tab, setTab] = useState<'rentroll' | 'debtors' | 'cashbook' | 'board'>('board')
  return (
    <>
      <PageHeader title="Reports" sub="Standard reports drawn live from the same records. Every figure drills down to the account, its transactions and documents. Use Copy CSV to take a report into Excel." />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'board', label: 'Board pack summary' }, { id: 'rentroll', label: 'Rent roll' }, { id: 'debtors', label: 'Debtors and ageing' }, { id: 'cashbook', label: 'Cash book by channel' }]} />
      {tab === 'rentroll' && <RentRoll />}
      {tab === 'debtors' && <Debtors />}
      {tab === 'cashbook' && <CashBook />}
      {tab === 'board' && <Board />}
    </>
  )
}

function RentRoll() {
  const s = useStore()
  const rows = s.leases.filter(l => l.status === 'Active').map(l => ({ l, p: s.persons.find(p => p.id === l.personId)!, u: s.units.find(u => u.id === l.unitId)!, bal: E.balance(s, l.accNo) }))
  const total = rows.reduce((a, r) => a + r.l.monthlyRent, 0)
  const text = csv([['Account', 'Tenant', 'Unit', 'Estate', 'Rent', 'Balance', 'Lease end'], ...rows.map(r => [r.l.accNo, r.p.name, r.u.mhcNo, s.estates.find(e => e.id === r.u.estateId)!.name, r.l.monthlyRent, Math.round(r.bal), r.l.end])])
  return <Card title={`Rent roll: ${rows.length} active leases, ${mwk(total)} a month`} actions={<CopyBtn text={text} label="Copy CSV" />}>
    <Table head={['Account', 'Tenant', 'Unit', 'Estate', 'Rent', 'Balance', 'Lease end']}>
      {rows.map(r => <tr key={r.l.id}><Td><Link onClick={() => open({ type: 'account', id: r.l.accNo })}>{r.l.accNo}</Link></Td><Td>{r.p.name}</Td><Td>{r.u.mhcNo}</Td><Td>{s.estates.find(e => e.id === r.u.estateId)!.name}</Td><Td right>{mwk(r.l.monthlyRent)}</Td><Td right>{mwk(r.bal)}</Td><Td>{fmtDate(r.l.end)}</Td></tr>)}
    </Table>
  </Card>
}

function Debtors() {
  const s = useStore(); const t = today()
  const rows = useMemo(() => E.arrearsAccounts(s).map(({ l, bal }) => {
    const b: Record<string, number> = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 }; let rem = bal
    for (const x of s.txns.filter(x => x.accNo === l.accNo && x.debit > 0).sort((a, c) => c.date.localeCompare(a.date))) { if (rem <= 0) break; const amt = Math.min(rem, x.debit); const age = daysBetween(x.date, t); b[age <= 30 ? '0-30' : age <= 60 ? '31-60' : age <= 90 ? '61-90' : '90+'] += amt; rem -= amt }
    if (rem > 0) b['90+'] += rem
    return { l, bal, b, p: s.persons.find(p => p.id === l.personId)! }
  }).sort((a, c) => c.bal - a.bal), [s])
  const text = csv([['Account', 'Tenant', 'Phone', '0-30', '31-60', '61-90', '90+', 'Total'], ...rows.map(r => [r.l.accNo, r.p.name, r.p.phone, ...Object.values(r.b).map(Math.round), Math.round(r.bal)])])
  return <Card title={`Debtors list: ${rows.length} accounts, ${mwk(rows.reduce((a, r) => a + r.bal, 0))}`} actions={<CopyBtn text={text} label="Copy CSV" />}>
    <Table head={['Account', 'Tenant', '0-30 days', '31-60', '61-90', 'Over 90', 'Total', 'Status']}>
      {rows.map(r => <tr key={r.l.id}><Td><Link onClick={() => open({ type: 'account', id: r.l.accNo })}>{r.l.accNo}</Link></Td><Td>{r.p.name}</Td>{Object.values(r.b).map((v, i) => <Td key={i} right>{v ? mwk(v) : ''}</Td>)}<Td right className="font-semibold">{mwk(r.bal)}</Td><Td>{r.l.arrearsCase ? <Badge tone="red">Legal</Badge> : r.l.paymentPlan ? <Badge tone="blue">Plan</Badge> : ''}</Td></tr>)}
    </Table>
  </Card>
}

function CashBook() {
  const s = useStore()
  const [days, setDays] = useState(31)
  const from = new Date(); from.setDate(from.getDate() - days)
  const rows = s.payments.filter(p => p.status !== 'Duplicate rejected' && parse(p.receivedAt) >= from)
  const by = ['Airtel Money', 'TNM Mpamba', 'Bank', 'Cash'].map(c => ({ c, n: rows.filter(r => r.channel === c).length, v: rows.filter(r => r.channel === c).reduce((a, r) => a + r.amount, 0) }))
  const text = csv([['Received', 'Channel', 'Transaction ID', 'Account', 'Amount', 'Receipt', 'Status'], ...rows.map(p => [p.receivedAt, p.channel, p.txnId, p.accNo, p.amount, p.receiptNo, p.status])])
  return <Card title="Cash book" actions={<div className="flex gap-2"><select className="rounded-lg border border-slate-300 px-2 text-[13px]" value={days} onChange={e => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={31}>Last 31 days</option><option value={92}>Last 3 months</option></select><CopyBtn text={text} label="Copy CSV" /></div>}>
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">{by.map(b => <Stat key={b.c} label={b.c} value={mwkShort(b.v)} sub={`${b.n} receipts`} />)}</div>
    <Table head={['Received', 'Channel', 'Transaction ID', 'Account', 'Amount', 'Receipt']}>
      {rows.slice(0, 200).map(p => <tr key={p.id}><Td>{fmtDateTime(p.receivedAt)}</Td><Td>{p.channel}</Td><Td className="font-mono text-xs">{p.txnId}</Td><Td>{p.accNo}</Td><Td right>{mwk(p.amount)}</Td><Td className="text-xs">{p.receiptNo || p.status}</Td></tr>)}
    </Table>
  </Card>
}

function Board() {
  const s = useStore(); const gl = E.glBalances(s)
  const periods = E.billingPeriods(s).slice(-3)
  const billed = (p: string) => s.txns.filter(t => t.period === p && t.type === 'Bill').reduce((a, t) => a + t.debit, 0)
  const ageing = E.ageing(s)
  const maintOpen = s.maintenance.filter(m => !['Closed', 'Completed'].includes(m.status)).length
  const rev = (a: string) => -(gl[a] || 0)
  return <div className="grid xl:grid-cols-2 gap-4">
    <Card title="Income recognised (all periods in the system)">
      <Table head={['Line', 'MWK']}>
        {[['Rental income', rev('4100')], ['Ground rent income', rev('4110')], ['Penalty income', rev('4200')], ['Property sale proceeds', rev('4300')], ['Repairs and maintenance', gl['5100'] || 0], ['Mobile money charges', gl['5300'] || 0], ['Bad debts written off', gl['5200'] || 0]].map(([k, v]) => <tr key={k as string}><Td>{k}</Td><Td right>{mwk(v as number)}</Td></tr>)}
      </Table>
    </Card>
    <Card title="Key indicators">
      <Table head={['Indicator', 'Value']}>
        {[['Billed, last three periods', periods.map(p => `${periodLabel(p).slice(0, 3)} ${mwkShort(billed(p))}`).join(' · ')], ['Arrears over 90 days', mwk(ageing['90+'])], ['Accounts with an open legal case', String(s.leases.filter(l => l.arrearsCase).length)], ['Units vacant', String(s.units.filter(u => u.status === 'Vacant').length)], ['Open repairs', String(maintOpen)], ['Applicants waiting', String(s.applications.filter(a => a.status === 'Waiting').length)], ['Sales in progress', String(s.sales.filter(x => !['Title transferred'].includes(x.status)).length)], ['Unallocated receipts', mwk(-(gl['2400'] || 0))]].map(([k, v]) => <tr key={k}><Td>{k}</Td><Td right>{v}</Td></tr>)}
      </Table>
    </Card>
  </div>
}
