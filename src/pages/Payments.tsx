import { useMemo, useState } from 'react'
import { useStore, open, act } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Badge, Link, Select, Input, Btn, Field, Note, Tabs, Stat, Textarea } from '../components/ui'
import { mwk, fmtDateTime, today } from '../lib/format'
import type { PayChannel } from '../lib/types'

export default function Payments() {
  const s = useStore()
  const [tab, setTab] = useState<'receipts' | 'callback' | 'bank' | 'suspense' | 'settle'>('receipts')
  const suspense = s.payments.filter(p => p.status === 'Suspense')
  return (
    <>
      <PageHeader title="Payments and reconciliation" sub="Airtel Money and TNM Mpamba bill-pay callbacks, bank statement import and counter receipts. Payments match on the account number, duplicates are rejected by transaction ID, and every receipt posts to accounting at once." />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'receipts', label: 'Receipts register' }, { id: 'callback', label: 'Simulate mobile money' }, { id: 'bank', label: 'Bank statement import' }, { id: 'suspense', label: `Suspense queue (${suspense.length})` }, { id: 'settle', label: 'Settlement and reconciliation' }]} />
      {tab === 'receipts' && <Receipts />}
      {tab === 'callback' && <Callback />}
      {tab === 'bank' && <BankImport />}
      {tab === 'suspense' && <Suspense />}
      {tab === 'settle' && <Settlement />}
    </>
  )
}

function Receipts() {
  const s = useStore(); const [ch, setCh] = useState('all'); const [st, setSt] = useState('all'); const [q, setQ] = useState('')
  const rows = useMemo(() => s.payments.filter(p => (ch === 'all' || p.channel === ch) && (st === 'all' || p.status === st) && (!q || `${p.accNo} ${p.txnId} ${p.receiptNo} ${p.payerName}`.toLowerCase().includes(q.toLowerCase()))).slice(0, 300), [s, ch, st, q])
  return <Card title="All payments" actions={<div className="flex flex-wrap gap-2"><Input placeholder="Account, txn ID, receipt" value={q} onChange={e => setQ(e.target.value)} className="!min-h-8 !py-1 w-48 text-[13px]" /><Select value={ch} onChange={e => setCh(e.target.value)} className="!min-h-8 !py-1 w-36 text-[13px]"><option value="all">All channels</option>{['Airtel Money', 'TNM Mpamba', 'Bank', 'Cash'].map(c => <option key={c}>{c}</option>)}</Select><Select value={st} onChange={e => setSt(e.target.value)} className="!min-h-8 !py-1 w-40 text-[13px]"><option value="all">All statuses</option>{['Matched', 'Suspense', 'Cleared from suspense', 'Duplicate rejected'].map(c => <option key={c}>{c}</option>)}</Select></div>}>
    <Table head={['Received', 'Channel', 'Transaction ID', 'Account', 'Payer', 'Amount', 'Status', 'Receipt', 'Settled']}>
      {rows.map(p => <tr key={p.id}><Td className="whitespace-nowrap">{fmtDateTime(p.receivedAt)}</Td><Td>{p.channel}</Td><Td className="font-mono text-xs">{p.txnId}</Td><Td>{E.accountInfo(s, p.accNo).person ? <Link onClick={() => open({ type: 'account', id: p.accNo })}>{p.accNo}</Link> : <span className="text-slate-500">{p.accNo}</span>}</Td><Td>{p.payerName}</Td><Td right>{mwk(p.amount)}</Td><Td><Badge>{p.status}</Badge></Td><Td className="text-xs">{p.receiptNo}</Td><Td>{p.status === 'Duplicate rejected' ? '' : p.settled ? 'Yes' : <Badge tone="amber">Pending</Badge>}</Td></tr>)}
    </Table>
    {s.payments.length > 300 && <p className="text-xs text-slate-500 mt-2">Showing the latest 300.</p>}
  </Card>
}

function Callback() {
  const s = useStore()
  const [ch, setCh] = useState<'Airtel Money' | 'TNM Mpamba'>('TNM Mpamba'); const [acc, setAcc] = useState('10234'); const [amt, setAmt] = useState('180000'); const [msisdn, setMsisdn] = useState('0999124521')
  const [lastTxn, setLastTxn] = useState('')
  const v = E.validateAccount(s, acc)
  const send = (txnId?: string) => {
    const id = txnId || `${ch === 'Airtel Money' ? 'AM' : 'MP'}${Date.now().toString().slice(-9)}`
    const r = act(st => E.receivePayment(st, { channel: ch, accNo: acc, amount: Number(amt), txnId: id, msisdn }), p => p.status === 'Matched' ? `Callback accepted. Receipt ${p.receiptNo}; SMS sent; journal posted.` : p.status === 'Suspense' ? 'Account not found: payment held in suspense.' : 'Duplicate transaction ID: callback rejected, nothing posted.')
    if (r) setLastTxn(id)
  }
  return <div className="grid lg:grid-cols-2 gap-4">
    <Card title="Operator callback">
      <p className="text-sm text-slate-600 mb-3">This plays the operator's server. The tenant pays MHC's merchant code with their account number as the reference; the operator calls MHC-MIS back.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Operator"><Select value={ch} onChange={e => setCh(e.target.value as 'TNM Mpamba')}><option>Airtel Money</option><option>TNM Mpamba</option></Select></Field>
        <Field label="Merchant code"><Input readOnly value={ch === 'Airtel Money' ? s.config.merchant.airtel : s.config.merchant.mpamba} /></Field>
        <Field label="Account number (reference)" hint={v ? <span className="text-emerald-700">Validated: {v.name}, due {mwk(v.due)}</span> : <span className="text-amber-700">Unknown account: will go to suspense</span>}><Input value={acc} onChange={e => setAcc(e.target.value.trim())} /></Field>
        <Field label="Amount (MWK)"><Input value={amt} onChange={e => setAmt(e.target.value.replace(/[^0-9]/g, ''))} /></Field>
        <Field label="Payer phone"><Input value={msisdn} onChange={e => setMsisdn(e.target.value)} /></Field>
      </div>
      <div className="flex flex-wrap gap-2 mt-4"><Btn onClick={() => send()}>Send payment callback</Btn><Btn kind="secondary" disabled={!lastTxn} onClick={() => send(lastTxn)} title="Resend the last transaction ID">Resend same transaction (duplicate)</Btn></div>
      {lastTxn && <p className="text-xs text-slate-500 mt-2">Last transaction ID: <span className="font-mono">{lastTxn}</span></p>}
    </Card>
    <Card title="What happens">
      <ol className="list-decimal ml-5 text-sm space-y-1.5">
        <li>Before payment the operator asks MHC-MIS to validate the account; the tenant sees the name on their phone.</li>
        <li>On the callback the transaction ID is checked against every earlier payment, so a retried callback can never post twice.</li>
        <li>A matched payment credits the tenant account, issues receipt RC-…, files it in the document store and sends an SMS, email and app notification.</li>
        <li>The journal Dr mobile money clearing / Cr Tenant receivables goes to the accounting revenue module at once; the dashboard updates.</li>
        <li>Unknown references go to the suspense queue for a cashier to allocate the same day.</li>
      </ol>
      <div className="mt-4"><Note>For the tenant's side of the same flow, use the USSD simulator or the Tenant app.</Note></div>
    </Card>
  </div>
}

function BankImport() {
  const s = useStore()
  const sample = useMemo(() => {
    const accs = E.arrearsAccounts(s).slice(0, 3)
    return ['date,reference,amount,narrative', ...accs.map((a, i) => `${today()},FT${Date.now().toString().slice(-6)}${i},${a.l.monthlyRent},MHC RENT ${a.l.accNo} ${s.persons.find(p => p.id === a.l.personId)?.name.split(' ')[1].toUpperCase()}`), `${today()},FT${Date.now().toString().slice(-6)}9,95000,CASH DEP HOUSING NO REF`].join('\n')
  }, [])
  const [text, setText] = useState(sample)
  const [result, setResult] = useState<{ m: number; su: number; d: number } | null>(null)
  return <Card title="Import a bank statement">
    <p className="text-sm text-slate-600 mb-3">Paste lines from the collection account statement (CSV: date, reference, amount, narrative). The account number is read from the narrative. In production the file arrives by SFTP or bank API each morning.</p>
    <Textarea rows={7} value={text} onChange={e => setText(e.target.value)} className="font-mono text-[13px]" />
    <div className="flex gap-2 mt-3"><Btn onClick={() => { const r = act(st => E.importBankStatement(st, text)); if (r) setResult({ m: r.filter(p => p.status === 'Matched').length, su: r.filter(p => p.status === 'Suspense').length, d: r.filter(p => p.status === 'Duplicate rejected').length }) }}>Import and match</Btn><Btn kind="secondary" onClick={() => setText(sample)}>Reset sample</Btn></div>
    {result && <div className="mt-3"><Note>{result.m} matched and receipted, {result.su} sent to suspense, {result.d} duplicates rejected. Importing the same file again rejects every line as a duplicate.</Note></div>}
  </Card>
}

function Suspense() {
  const s = useStore(); const items = s.payments.filter(p => p.status === 'Suspense')
  const [acc, setAcc] = useState<Record<string, string>>({})
  return <Card title="Unmatched receipts">
    <Note>Money is in MHC's account but the reference did not match an account. It sits in 2400 Unallocated receipts until a cashier allocates it. Target: cleared the same day.</Note>
    <Table className="mt-3" head={['Received', 'Channel', 'Transaction ID', 'Reference given', 'Payer', 'Amount', 'Allocate to account']} empty="Suspense is clear.">
      {items.map(p => { const v = acc[p.id] ? E.validateAccount(s, acc[p.id]) : null; return <tr key={p.id}><Td>{fmtDateTime(p.receivedAt)}</Td><Td>{p.channel}</Td><Td className="font-mono text-xs">{p.txnId}</Td><Td>{p.narrative || p.accNo}</Td><Td>{p.payerName || p.msisdn}</Td><Td right>{mwk(p.amount)}</Td><Td><div className="flex gap-2 items-center"><Input value={acc[p.id] || ''} onChange={e => setAcc({ ...acc, [p.id]: e.target.value })} placeholder="e.g. 10240" className="!min-h-8 !py-1 w-28 text-[13px]" /><Btn size="sm" disabled={!v} onClick={() => act(st => E.clearSuspense(st, p.id, acc[p.id]), 'Allocated, receipted and posted.')}>Allocate</Btn></div>{v && <div className="text-xs text-emerald-700 mt-1">{v.name}</div>}</Td></tr> })}
    </Table>
  </Card>
}

function Settlement() {
  const s = useStore()
  const ch = (c: PayChannel) => s.payments.filter(p => p.channel === c && !p.settled && p.status !== 'Duplicate rejected')
  const gl = E.glBalances(s)
  return <div className="grid lg:grid-cols-2 gap-4">
    {(['Airtel Money', 'TNM Mpamba'] as const).map(c => { const items = ch(c); const gross = items.reduce((a, p) => a + p.amount, 0); const fee = items.reduce((a, p) => a + p.fee, 0)
      return <Card key={c} title={`${c} settlement`}>
        <div className="grid grid-cols-3 gap-2"><Stat label="Unsettled payments" value={String(items.length)} /><Stat label="Gross" value={mwk(gross)} /><Stat label="Fees" value={mwk(fee)} /></div>
        <p className="text-sm text-slate-600 mt-3">Clearing account {c === 'Airtel Money' ? '1110' : '1120'} balance in the ledger: <b>{mwk(gl[c === 'Airtel Money' ? '1110' : '1120'] || 0)}</b>. It should equal the unsettled gross.</p>
        <div className="mt-3"><Btn disabled={!items.length} onClick={() => act(st => E.settle(st, c), r => `Settlement reconciled: ${r.n} payments, net ${mwk(r.gross - r.fee)} to bank, fees ${mwk(r.fee)}.`)}>Import settlement report and reconcile</Btn></div>
      </Card> })}
    <Card title="Daily control totals" className="lg:col-span-2"><ControlTotals /></Card>
  </div>
}

export function ControlTotals() {
  const s = useStore(); const gl = E.glBalances(s); const sub = E.subledgerTotals(s)
  const rows: [string, number, number][] = [['Tenant receivables (1200)', gl['1200'] || 0, sub.ten], ['Sales receivables (1210)', gl['1210'] || 0, sub.sal]]
  return <Table head={['Control account', 'General ledger', 'MIS sub-ledger', 'Difference', '']}>
    {rows.map(([n, a, b]) => <tr key={n}><Td>{n}</Td><Td right>{mwk(a)}</Td><Td right>{mwk(b)}</Td><Td right>{mwk(a - b)}</Td><Td><Badge tone={Math.round(a - b) === 0 ? 'green' : 'red'}>{Math.round(a - b) === 0 ? 'In balance' : 'Exception'}</Badge></Td></tr>)}
  </Table>
}
