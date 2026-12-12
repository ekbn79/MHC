import { useMemo, useState } from 'react'
import { useStore, open } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Badge, Link, Select, Input, Tabs, CopyBtn, Note } from '../components/ui'
import { mwk, fmtDateTime, csv } from '../lib/format'
import { ControlTotals } from './Payments'

export default function Ledger() {
  const s = useStore()
  const [tab, setTab] = useState<'journal' | 'tb' | 'revenue'>('journal')
  return (
    <>
      <PageHeader title="Accounting ledger" sub={<>MHC-MIS is the sub-ledger for rent, ground rent, penalties, deposits and sale instalments. Every event posts a balanced journal to the accounting system's revenue module ({s.config.accounting.system}, {s.config.accounting.mode.toLowerCase()}). The GL reference on each line is the accounting system's ID.</>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'journal', label: 'Journal postings' }, { id: 'tb', label: 'Trial balance and control' }, { id: 'revenue', label: 'Revenue by estate' }]} />
      {tab === 'journal' && <Journal />}
      {tab === 'tb' && <TrialBalance />}
      {tab === 'revenue' && <Revenue />}
    </>
  )
}

function Journal() {
  const s = useStore(); const [src, setSrc] = useState('all'); const [q, setQ] = useState(''); const [openId, setOpen] = useState('')
  const sources = [...new Set(s.journals.map(j => j.source))].sort()
  const rows = useMemo(() => s.journals.filter(j => (src === 'all' || j.source === src) && (!q || `${j.ref} ${j.memo} ${j.glRef}`.toLowerCase().includes(q.toLowerCase()))).slice(0, 250), [s, src, q])
  return <Card title={`${s.journals.length} journals`} actions={<div className="flex gap-2"><Input placeholder="Ref, memo, GL ref" value={q} onChange={e => setQ(e.target.value)} className="!min-h-8 !py-1 w-44 text-[13px]" /><Select value={src} onChange={e => setSrc(e.target.value)} className="!min-h-8 !py-1 w-48 text-[13px]"><option value="all">All event types</option>{sources.map(x => <option key={x}>{x}</option>)}</Select></div>}>
    <Table head={['Date', 'Event', 'Ref', 'Memo', 'Amount', 'GL ref', 'Status']}>
      {rows.map(j => { const amt = j.lines.reduce((a, l) => a + l.debit, 0); return [
        <tr key={j.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => setOpen(openId === j.id ? '' : j.id)}><Td className="whitespace-nowrap">{fmtDateTime(j.date)}</Td><Td>{j.source}</Td><Td className="text-xs">{j.ref}</Td><Td>{j.memo}</Td><Td right>{mwk(amt)}</Td><Td className="font-mono text-xs">{j.glRef}</Td><Td><Badge>{j.glStatus}</Badge></Td></tr>,
        openId === j.id && <tr key={j.id + 'l'}><td colSpan={7} className="bg-slate-50 px-4 py-2"><table className="text-sm w-full max-w-2xl"><tbody>{j.lines.map((l, i) => <tr key={i}><td className="py-1 pr-3">{l.account} {E.COA[l.account]}</td><td className="pr-3 text-xs text-slate-500">{l.estateId ? s.estates.find(e => e.id === l.estateId)?.name : ''}{l.accNo && <> · <Link onClick={() => open({ type: 'account', id: l.accNo! })}>{l.accNo}</Link></>}</td><td className="text-right num pr-3">{l.debit ? 'Dr ' + mwk(l.debit) : ''}</td><td className="text-right num">{l.credit ? 'Cr ' + mwk(l.credit) : ''}</td></tr>)}</tbody></table></td></tr>] })}
    </Table>
    <p className="text-xs text-slate-500 mt-2">Click a row to see its lines. Showing the latest 250.</p>
  </Card>
}

function TrialBalance() {
  const s = useStore(); const gl = E.glBalances(s)
  const rows = Object.keys(E.COA).map(a => ({ a, v: gl[a] || 0 })).filter(r => r.v !== 0)
  const dr = rows.reduce((x, r) => x + Math.max(0, r.v), 0), cr = rows.reduce((x, r) => x + Math.max(0, -r.v), 0)
  const text = csv([['Account', 'Name', 'Debit', 'Credit'], ...rows.map(r => [r.a, E.COA[r.a], r.v > 0 ? Math.round(r.v) : '', r.v < 0 ? Math.round(-r.v) : ''])])
  return <div className="grid xl:grid-cols-2 gap-4">
    <Card title="Trial balance (MIS postings)" actions={<CopyBtn text={text} label="Copy CSV" />}>
      <Table head={['Account', 'Name', 'Debit', 'Credit']}>
        {rows.map(r => <tr key={r.a}><Td>{r.a}</Td><Td>{E.COA[r.a]}</Td><Td right>{r.v > 0 ? mwk(r.v) : ''}</Td><Td right>{r.v < 0 ? mwk(-r.v) : ''}</Td></tr>)}
        <tr className="font-semibold border-t-2 border-slate-300"><Td>Total</Td><Td></Td><Td right>{mwk(dr)}</Td><Td right>{mwk(cr)}</Td></tr>
      </Table>
    </Card>
    <div className="space-y-4">
      <Card title="Control totals: sub-ledger versus GL"><ControlTotals /><p className="text-xs text-slate-500 mt-2">Run daily in production with an exceptions report. Month-end close becomes a check, not a rebuild.</p></Card>
      <Card title="Posting rules"><Note>Bill: Dr 1200 / Cr 4100 or 4110 · Penalty: Dr 1200 / Cr 4200 · Payment: Dr clearing / Cr 1200 · Settlement: Dr 1100 + Dr 5300 fees / Cr clearing · Deposit: Dr 1200 / Cr 2100 · Sale instalment: Dr 1210 / Cr 4300 · Repair: Dr 5100 / Cr 2200 · Write-off: Dr 5200 / Cr 1200 · Unmatched: Dr clearing / Cr 2400.</Note></Card>
    </div>
  </div>
}

function Revenue() {
  const s = useStore()
  const inc = ['4100', '4110', '4200', '4300']
  const rows = s.estates.map(e => { const r: Record<string, number> = {}; for (const j of s.journals) for (const l of j.lines) if (l.estateId === e.id && inc.includes(l.account)) r[l.account] = (r[l.account] || 0) + l.credit - l.debit; return { e, r, t: inc.reduce((a, k) => a + (r[k] || 0), 0) } })
  const text = csv([['Estate', ...inc.map(a => E.COA[a]), 'Total'], ...rows.map(x => [x.e.name, ...inc.map(a => Math.round(x.r[a] || 0)), Math.round(x.t)])])
  return <Card title="Revenue recognised by estate and income type (all periods)" actions={<CopyBtn text={text} label="Copy CSV" />}>
    <Table head={['Estate', ...inc.map(a => E.COA[a]), 'Total']}>
      {rows.map(x => <tr key={x.e.id}><Td><b>{x.e.name}</b>, {x.e.city}</Td>{inc.map(a => <Td key={a} right>{mwk(x.r[a] || 0)}</Td>)}<Td right className="font-semibold">{mwk(x.t)}</Td></tr>)}
    </Table>
  </Card>
}
