import { useMemo } from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts'
import { useStore, open } from '../store/store'
import * as E from '../store/engine'
import { Card, Stat, PageHeader, Table, Td, Badge, Link } from '../components/ui'
import { mwkShort, mwk, periodLabel, fmtDateTime, parse, num, now } from '../lib/format'

export default function Dashboard() {
  const s = useStore()
  const d = useMemo(() => {
    const periods = E.billingPeriods(s).slice(-6)
    const billDay = s.config.billingDay
    const window = (p: string) => { const [y, m] = p.split('-').map(Number); return [new Date(y, m - 2, billDay), new Date(y, m - 1, billDay)] as const }
    const ok = s.payments.filter(p => p.status === 'Matched' || p.status === 'Cleared from suspense')
    const series = periods.map(p => {
      const billed = s.txns.filter(t => t.period === p && (t.type === 'Bill')).reduce((a, t) => a + t.debit, 0)
      const [a, b] = window(p)
      const collected = ok.filter(x => !E.isSaleAcc(x.accNo) && parse(x.receivedAt) >= a && parse(x.receivedAt) < b).reduce((acc, x) => acc + x.amount, 0)
      return { p: periodLabel(p).slice(0, 3), billed, collected, rate: billed ? collected / billed : 0 }
    })
    const cur = series[series.length - 1] || { billed: 0, collected: 0, rate: 0 }
    const prev = series[series.length - 2]
    const curP = periods[periods.length - 1]
    const [ca] = curP ? window(curP) : [new Date()]
    const byChannel = ['Airtel Money', 'TNM Mpamba', 'Bank', 'Cash'].map(c => ({ c, v: ok.filter(x => x.channel === c && parse(x.receivedAt) >= ca).reduce((a, x) => a + x.amount, 0) }))
    const arrears = E.arrearsAccounts(s).reduce((a, x) => a + x.bal, 0)
    const ageing = E.ageing(s)
    const lettable = s.units.filter(u => u.kind !== 'Plot' && u.status !== 'Sold' && u.status !== 'Condemned')
    const occ = lettable.filter(u => u.status === 'Occupied').length
    const openMaint = s.maintenance.filter(m => m.status !== 'Closed' && m.status !== 'Completed')
    const overdueMaint = openMaint.filter(m => m.slaDue < now())
    const pipeline = s.sales.filter(x => !['Title transferred', 'Paid in full'].includes(x.status))
    const byEstate = s.estates.map(e => {
      const accs = s.leases.filter(l => s.units.find(u => u.id === l.unitId)?.estateId === e.id)
      const billed = s.txns.filter(t => t.period === curP && t.type === 'Bill' && accs.some(l => l.accNo === t.accNo)).reduce((a, t) => a + t.debit, 0)
      const col = ok.filter(x => parse(x.receivedAt) >= ca && accs.some(l => l.accNo === x.accNo)).reduce((a, x) => a + x.amount, 0)
      const arr = accs.reduce((a, l) => a + Math.max(0, E.balance(s, l.accNo)), 0)
      const units = s.units.filter(u => u.estateId === e.id && u.kind !== 'Plot'); const o = units.filter(u => u.status === 'Occupied').length
      return { e, billed, col, rate: billed ? col / billed : 0, arr, occ: units.length ? o / units.length : 0 }
    })
    const suspense = s.payments.filter(p => p.status === 'Suspense')
    const gl = E.glBalances(s); const sub = E.subledgerTotals(s)
    return { series, cur, prev, byChannel, arrears, ageing, occ, lettable: lettable.length, openMaint, overdueMaint, pipeline, byEstate, suspense, inBalance: Math.round(gl['1200'] || 0) === Math.round(sub.ten) && Math.round(gl['1210'] || 0) === Math.round(sub.sal), curP }
  }, [s])

  const pct = (n: number) => Math.round(n * 100) + '%'
  return (
    <>
      <PageHeader title="Management dashboard" sub={<>Live from the sub-ledger and the accounting revenue module. Current billing period: <b>{d.curP ? periodLabel(d.curP) : '—'}</b>. Collection counts receipts since that period's bill run.</>} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Stat label="Billed this period" value={mwkShort(d.cur.billed)} sub={`${s.leases.filter(l => l.status === 'Active').length} active accounts`} onClick={() => (location.hash = 'billing')} />
        <Stat label="Collected so far" value={mwkShort(d.cur.collected)} sub={<>Collection rate <b className={d.cur.rate >= 0.85 ? 'text-emerald-700' : 'text-amber-700'}>{pct(d.cur.rate)}</b>{d.prev ? `, last period ${pct(d.prev.rate)}` : ''}</>} onClick={() => (location.hash = 'payments')} />
        <Stat label="Total arrears" value={mwkShort(d.arrears)} tone="bad" sub={`${E.arrearsAccounts(s).length} accounts, ${mwkShort(d.ageing['90+'])} over 90 days`} onClick={() => (location.hash = 'reports')} />
        <Stat label="Occupancy" value={pct(d.occ / Math.max(1, d.lettable))} sub={`${d.occ} of ${d.lettable} lettable units`} onClick={() => (location.hash = 'estates')} />
        <Stat label="Open repairs" value={num(d.openMaint.length)} tone={d.overdueMaint.length ? 'warn' : 'default'} sub={`${d.overdueMaint.length} past service level`} onClick={() => (location.hash = 'maintenance')} />
        <Stat label="Sales pipeline" value={mwkShort(d.pipeline.reduce((a, x) => a + (x.agreedPrice || x.listPrice), 0))} sub={`${d.pipeline.length} open sales`} onClick={() => (location.hash = 'sales')} />
        <Stat label="Waiting list" value={num(s.applications.filter(a => a.status === 'Waiting').length)} sub={`${s.applications.filter(a => a.status === 'Pending verification').length} pending NRIS`} onClick={() => (location.hash = 'applications')} />
        <Stat label="Ledger control" value={d.inBalance ? 'In balance' : 'Difference'} tone={d.inBalance ? 'good' : 'bad'} sub={`${d.suspense.length} items in suspense`} onClick={() => (location.hash = 'ledger')} />
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4 mb-4">
        <Card title="Billed versus collected, last six periods">
          <div className="h-72"><ResponsiveContainer><BarChart data={d.series} margin={{ left: 8, right: 8 }}><CartesianGrid vertical={false} stroke="#e2e8f0" /><XAxis dataKey="p" tickLine={false} axisLine={false} fontSize={12} /><YAxis tickFormatter={v => (v / 1e6).toFixed(0) + 'm'} tickLine={false} axisLine={false} fontSize={12} width={36} /><Tooltip formatter={(v: any) => mwk(Number(v))} /><Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} /><Bar dataKey="billed" name="Billed" fill="#9fb3e8" radius={[4, 4, 0, 0]} /><Bar dataKey="collected" name="Collected" fill="#2449b4" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Card>
        <Card title="Collections this period by channel">
          <div className="space-y-3 mt-1">{d.byChannel.map(c => { const tot = d.byChannel.reduce((a, x) => a + x.v, 0) || 1; return <div key={c.c}><div className="flex justify-between text-sm"><span>{c.c}</span><span className="num">{mwk(c.v)}</span></div><div className="h-2.5 bg-slate-100 rounded-full mt-1"><div className="h-full rounded-full bg-brand-600" style={{ width: `${(c.v / tot) * 100}%` }} /></div></div> })}</div>
          <h4 className="font-semibold text-sm mt-6 mb-2">Arrears ageing</h4>
          <div className="grid grid-cols-4 gap-2 text-center">{Object.entries(d.ageing).map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 py-2"><div className="text-xs text-slate-500">{k} days</div><div className="text-sm font-semibold num">{mwkShort(v)}</div></div>)}</div>
        </Card>
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4">
        <Card title="Performance by estate">
          <Table head={['Estate', 'Billed', 'Collected', 'Rate', 'Arrears', 'Occupancy']}>
            {d.byEstate.map(r => <tr key={r.e.id}><Td><b>{r.e.name}</b><div className="text-xs text-slate-500">{r.e.city}</div></Td><Td right>{mwkShort(r.billed)}</Td><Td right>{mwkShort(r.col)}</Td><Td right><span className={r.rate >= 0.85 ? 'text-emerald-700' : r.rate >= 0.6 ? 'text-amber-700' : 'text-flag'}>{pct(r.rate)}</span></Td><Td right>{mwkShort(r.arr)}</Td><Td right>{pct(r.occ)}</Td></tr>)}
          </Table>
        </Card>
        <Card title="Live postings to accounting" actions={<a href="#ledger" className="text-sm text-brand-700 hover:underline">Open ledger</a>}>
          <ul className="divide-y divide-slate-100">{s.journals.slice(0, 8).map(j => {
            const amt = j.lines.reduce((a, l) => a + l.debit, 0); const acc = j.lines.find(l => l.accNo)?.accNo
            return <li key={j.id} className="py-2 flex gap-3 text-sm"><div className="min-w-0 flex-1"><div className="truncate">{j.memo}</div><div className="text-xs text-slate-500">{fmtDateTime(j.date)} · {j.source} · {j.glRef} {acc && <> · <Link onClick={() => open({ type: 'account', id: acc })}>{acc}</Link></>}</div></div><div className="num font-medium">{mwkShort(amt)}</div></li>
          })}</ul>
        </Card>
      </div>
    </>
  )
}
