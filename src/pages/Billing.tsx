import { useState } from 'react'
import { useStore, open, act } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Badge, Link, Select, Btn, Note, Stat } from '../components/ui'
import { mwk, mwkShort, periodLabel, fmtDateTime, period as periodOf, addMonths } from '../lib/format'

export default function Billing() {
  const s = useStore()
  const periods = E.billingPeriods(s)
  const nextP = E.nextBillingPeriod()
  const options = [0, 1, 2].map(i => periodOf(addMonths(new Date(Number(nextP.slice(0, 4)), Number(nextP.slice(5)) - 1, 1), i)))
  const [per, setPer] = useState(options.find(p => !periods.includes(p)) || options[0])
  const runs = s.audit.filter(a => a.action === 'Billing run').slice(0, 5)
  const stageRuns = s.audit.filter(a => a.action === 'Reminder stage run').slice(0, 6)
  const arrears = E.arrearsAccounts(s).sort((a, b) => b.bal - a.bal)
  const already = periods.includes(per)
  return (
    <>
      <PageHeader title="Billing and reminders" sub={<>Bills are raised on the {s.config.billingDay}th for the next month and due on the {s.config.dueDay}th. Each bill posts Dr Tenant receivables / Cr Rental income in the accounting revenue module as it is raised, and goes to the tenant by SMS, email and app.</>} />
      <div className="grid md:grid-cols-3 gap-3 mb-4">
        <Stat label="Last period billed" value={periods.length ? periodLabel(periods[periods.length - 1]) : '—'} sub={`${s.txns.filter(t => t.period === periods[periods.length - 1] && t.type === 'Bill').length} bills`} />
        <Stat label="Accounts in arrears" value={String(arrears.length)} tone="bad" sub={mwk(arrears.reduce((a, x) => a + x.bal, 0))} />
        <Stat label="Messages sent (all time)" value={String(s.messages.length)} sub={`${s.messages.filter(m => m.channel === 'SMS').length} SMS · ${s.messages.filter(m => m.channel === 'Email').length} email`} />
      </div>
      <div className="grid xl:grid-cols-2 gap-4 mb-4">
        <Card title="Run monthly billing">
          <div className="flex flex-wrap gap-2 items-end">
            <label className="text-sm"><span className="block text-[13px] font-medium mb-1">Billing period</span><Select value={per} onChange={e => setPer(e.target.value)} className="w-48">{options.map(p => <option key={p} value={p}>{periodLabel(p)}{periods.includes(p) ? ' (billed)' : ''}</option>)}</Select></label>
            <Btn onClick={() => act(st => E.runBilling(st, per), r => r.count ? `${r.count} bills raised for ${periodLabel(per)}, ${mwk(r.total)}. Posted to accounting and sent to tenants.` : 'Nothing to bill: every account already has a bill for this period.')}>{already ? 'Bill any missed accounts' : `Raise bills for ${periodLabel(per)}`}</Btn>
          </div>
          <p className="text-xs text-slate-500 mt-2">Runs automatically on the {s.config.billingDay}th in production. The Billing officer role is needed to run it by hand. Rent, ground rent and sale instalments use the same engine. A second run for the same period skips accounts already billed.</p>
          <h4 className="font-semibold text-sm mt-4 mb-1">Recent runs</h4>
          <ul className="text-sm space-y-1">{runs.map(r => <li key={r.id}><span className="text-slate-500">{fmtDateTime(r.at)}</span> · {r.entity}: {r.detail} · {r.user}</li>)}{!runs.length && <li className="text-slate-500">Seeded history was billed automatically. Your runs appear here.</li>}</ul>
        </Card>
        <Card title="Reminder calendar">
          <Table head={['Day', 'Stage', 'Channels', '']}>
            {s.config.reminderStages.map(st => <tr key={st.id}><Td right>{st.day}</Td><Td>{st.label}{st.action === 'penalty' && <div className="text-xs text-slate-500">Adds {s.config.penaltyPct}% penalty (Dr receivables / Cr penalty income)</div>}{st.action === 'case' && <div className="text-xs text-slate-500">Files a demand letter and opens a legal case</div>}</Td><Td>{st.channels.join(', ')}</Td><Td><Btn size="sm" kind="secondary" onClick={() => act(stt => E.runReminderStage(stt, st.id), r => `${st.label}: ${r.n} accounts messaged${r.penalties ? `, penalties ${mwk(r.penalties)}` : ''}${r.cases ? `, ${r.cases} cases opened` : ''}.`)}>Run now</Btn></Td></tr>)}
          </Table>
          <p className="text-xs text-slate-500 mt-2">Each stage runs itself on its day in production. "Run now" simulates that day. Calendar, channels and wording are set on the Settings screen.</p>
          {stageRuns.length > 0 && <ul className="text-sm space-y-1 mt-3">{stageRuns.map(r => <li key={r.id}><span className="text-slate-500">{fmtDateTime(r.at)}</span> · {r.entity}: {r.detail}</li>)}</ul>}
        </Card>
      </div>
      <Card title="Arrears list">
        <Note>Accounts with a balance. Open an account to agree a payment plan, send a statement, or (Manager) write off.</Note>
        <Table className="mt-3" head={['Account', 'Tenant', 'Unit', 'Rent', 'Balance', 'Months', 'Case', 'Plan']}>
          {arrears.slice(0, 60).map(({ l, bal }) => <tr key={l.id}><Td><Link onClick={() => open({ type: 'account', id: l.accNo })}>{l.accNo}</Link></Td><Td>{s.persons.find(p => p.id === l.personId)?.name}</Td><Td>{s.units.find(u => u.id === l.unitId)?.mhcNo}</Td><Td right>{mwk(l.monthlyRent)}</Td><Td right className="font-semibold">{mwk(bal)}</Td><Td right>{(bal / l.monthlyRent).toFixed(1)}</Td><Td>{l.arrearsCase ? <Badge tone="red">{l.arrearsCase.stage}</Badge> : ''}</Td><Td>{l.paymentPlan ? <Badge>{l.paymentPlan.status}</Badge> : ''}</Td></tr>)}
        </Table>
        {arrears.length > 60 && <p className="text-xs text-slate-500 mt-2">Showing the 60 largest of {arrears.length}. Full list in Reports › Debtors.</p>}
      </Card>
    </>
  )
}
