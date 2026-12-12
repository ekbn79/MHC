import { useState } from 'react'
import { useStore, act, resetDemo, getState } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Btn, Note, Input, Select, Textarea, Tabs, Field, CopyBtn, Badge } from '../components/ui'
import { mwk, fill } from '../lib/format'
import type { Config } from '../lib/types'

export default function Settings() {
  const s = useStore()
  const [tab, setTab] = useState<'general' | 'rent' | 'reminders' | 'templates' | 'rules' | 'roles' | 'data'>('general')
  const editable = E.can(s, 'config')
  const upd = (fn: (c: Config) => void, msg = 'Setting saved and logged.') => act(st => { E.require(st, 'config', 'change settings'); fn(st.config); E.audit(st, 'Setting changed', 'Configuration', msg) }, msg)
  return (
    <>
      <PageHeader title="Settings" sub="Business rules MHC can change without a developer: rent bands, reminder calendar, message wording, penalties, service levels, approval limits, payment codes and scoring. Every change is logged." />
      {!editable && <div className="mb-4"><Note tone="warn">You are signed in as {E.currentUser(s).role}. Only an Administrator can change settings; switch user in the top bar.</Note></div>}
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'general', label: 'General and payments' }, { id: 'rent', label: 'Rent bands' }, { id: 'reminders', label: 'Reminder calendar' }, { id: 'templates', label: 'Message templates' }, { id: 'rules', label: 'Rules and limits' }, { id: 'roles', label: 'Users and roles' }, { id: 'data', label: 'Demo data' }]} />
      {tab === 'general' && <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Organisation and channels"><div className="grid sm:grid-cols-2 gap-3">
          <Field label="Organisation"><Input defaultValue={s.config.orgName} onBlur={e => upd(c => { c.orgName = e.target.value })} disabled={!editable} /></Field>
          <Field label="USSD short code"><Input defaultValue={s.config.ussdCode} onBlur={e => upd(c => { c.ussdCode = e.target.value })} disabled={!editable} /></Field>
          <Field label="Billing day"><Input type="number" defaultValue={s.config.billingDay} onBlur={e => upd(c => { c.billingDay = Number(e.target.value) })} disabled={!editable} /></Field>
          <Field label="Due day"><Input type="number" defaultValue={s.config.dueDay} onBlur={e => upd(c => { c.dueDay = Number(e.target.value) })} disabled={!editable} /></Field>
        </div></Card>
        <Card title="Payment collection"><div className="grid sm:grid-cols-2 gap-3">
          <Field label="Airtel Money merchant code"><Input defaultValue={s.config.merchant.airtel} onBlur={e => upd(c => { c.merchant.airtel = e.target.value })} disabled={!editable} /></Field>
          <Field label="TNM Mpamba merchant code"><Input defaultValue={s.config.merchant.mpamba} onBlur={e => upd(c => { c.merchant.mpamba = e.target.value })} disabled={!editable} /></Field>
          <Field label="Collection bank"><Input defaultValue={s.config.merchant.bankName} onBlur={e => upd(c => { c.merchant.bankName = e.target.value })} disabled={!editable} /></Field>
          <Field label="Bank account"><Input defaultValue={s.config.merchant.bankAccount} onBlur={e => upd(c => { c.merchant.bankAccount = e.target.value })} disabled={!editable} /></Field>
          <Field label="Mobile money fee (%)"><Input type="number" step="0.1" defaultValue={s.config.mobileMoneyFeePct} onBlur={e => upd(c => { c.mobileMoneyFeePct = Number(e.target.value) })} disabled={!editable} /></Field>
        </div></Card>
        <Card title="Accounting link"><div className="grid sm:grid-cols-2 gap-3">
          <Field label="Accounting system"><Select value={s.config.accounting.system} onChange={e => upd(c => { c.accounting.system = e.target.value as Config['accounting']['system'] })} disabled={!editable}>{['QuickBooks Online', 'Sage 300', 'Odoo', 'Pastel', 'Microsoft Dynamics 365'].map(x => <option key={x}>{x}</option>)}</Select></Field>
          <Field label="Posting mode"><Select value={s.config.accounting.mode} onChange={e => upd(c => { c.accounting.mode = e.target.value as 'Real time' })} disabled={!editable}><option>Real time</option><option>Daily file</option></Select></Field>
        </div></Card>
        <Card title="Integrations behaviour">
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={s.config.nrisOutage} onChange={e => upd(c => { c.nrisOutage = e.target.checked }, e.target.checked ? 'NRIS outage simulation on' : 'NRIS outage simulation off')} disabled={!editable} />Simulate an NRIS outage (new applications go to "pending verification")</label>
        </Card>
      </div>}
      {tab === 'rent' && <Card title="Rent bands">
        <Table head={['Band', 'Description', 'Amount (MWK)', 'Units', 'Active leases', '']}>
          {s.config.rentBands.map((b, i) => <tr key={b.code}><Td><b>{b.code}</b></Td><Td>{b.label}</Td><Td><Input type="number" defaultValue={b.monthly} className="w-36 !min-h-8 !py-1" disabled={!editable} onBlur={e => upd(c => { c.rentBands[i].monthly = Number(e.target.value); getState().units.filter(u => u.rentBand === b.code).forEach(u => { if (u.kind === 'Plot') u.groundRentYear = Number(e.target.value); else u.monthlyRent = Number(e.target.value) }) }, `Band ${b.code} set to MWK ${Number(e.target.value).toLocaleString('en-GB')}. Applies to new leases; use rent review for sitting tenants.`)} /></Td><Td right>{s.units.filter(u => u.rentBand === b.code).length}</Td><Td right>{s.leases.filter(l => l.status === 'Active' && s.units.find(u => u.id === l.unitId)?.rentBand === b.code).length}</Td>
            <Td>{b.code !== 'P' && <Btn size="sm" kind="secondary" disabled={!editable} onClick={() => act(st => { E.require(st, 'config', 'apply rent reviews'); let n = 0; st.leases.filter(l => l.status === 'Active' && st.units.find(u => u.id === l.unitId)?.rentBand === b.code).forEach(l => { if (l.monthlyRent !== b.monthly) { l.monthlyRent = b.monthly; n++ } }); E.audit(st, 'Rent review applied', `Band ${b.code}`, `${n} leases set to MWK ${b.monthly}`); return n }, n => `Rent review: ${n} leases now ${mwk(b.monthly)} from the next bill.`)}>Apply rent review</Btn>}</Td></tr>)}
        </Table>
      </Card>}
      {tab === 'reminders' && <Card title="Reminder calendar">
        <Table head={['Day', 'Stage', 'SMS', 'Email', 'Push', 'Letter', 'Template', 'Action']}>
          {s.config.reminderStages.map((st, i) => <tr key={st.id}><Td><Input type="number" defaultValue={st.day} className="w-20 !min-h-8 !py-1" disabled={!editable} onBlur={e => upd(c => { c.reminderStages[i].day = Number(e.target.value) })} /></Td><Td>{st.label}</Td>
            {(['SMS', 'Email', 'Push', 'Letter'] as const).map(ch => <Td key={ch}><input type="checkbox" className="h-5 w-5" disabled={!editable} checked={st.channels.includes(ch)} onChange={e => upd(c => { const x = c.reminderStages[i]; x.channels = e.target.checked ? [...x.channels, ch] : x.channels.filter(y => y !== ch) })} /></Td>)}
            <Td>{s.config.templates.find(t => t.id === st.template)?.name}</Td><Td className="text-xs">{st.action === 'penalty' ? `Penalty ${s.config.penaltyPct}%` : st.action === 'case' ? 'Demand letter + case' : ''}</Td></tr>)}
        </Table>
      </Card>}
      {tab === 'templates' && <div className="grid lg:grid-cols-2 gap-3">{s.config.templates.map((t, i) => <Card key={t.id} title={t.name} actions={!t.ny ? <Badge tone="amber">Chichewa missing</Badge> : null}>
        <Field label="English"><Textarea rows={2} defaultValue={t.en} disabled={!editable} onBlur={e => upd(c => { c.templates[i].en = e.target.value })} /></Field>
        <Field label="Chichewa (draft for MHC translators)" className="mt-2"><Textarea rows={2} defaultValue={t.ny} disabled={!editable} onBlur={e => upd(c => { c.templates[i].ny = e.target.value })} /></Field>
        <p className="text-xs text-slate-500 mt-2">Preview: {fill(t.en, { month: 'January', amount: '180,000', acc: '10234', due: '5 Jan', ussd: s.config.ussdCode, airtel: s.config.merchant.airtel, mpamba: s.config.merchant.mpamba, balance: '0', ref: 'MP260103.1142', receipt: 'RC-500123', name: 'Chikondi', pos: 4, otp: '482913' })}</p>
      </Card>)}</div>}
      {tab === 'rules' && <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Arrears and approvals"><div className="grid sm:grid-cols-2 gap-3">
          <Field label="Late penalty (% of overdue balance)"><Input type="number" defaultValue={s.config.penaltyPct} disabled={!editable} onBlur={e => upd(c => { c.penaltyPct = Number(e.target.value) })} /></Field>
          <Field label="Repair approval limit (MWK)" hint="Above this a Manager approves"><Input type="number" defaultValue={s.config.maintenanceApprovalLimit} disabled={!editable} onBlur={e => upd(c => { c.maintenanceApprovalLimit = Number(e.target.value) })} /></Field>
        </div></Card>
        <Card title="Repair service levels (hours)"><div className="grid grid-cols-3 gap-3">{(['Emergency', 'Urgent', 'Routine'] as const).map(p => <Field key={p} label={p}><Input type="number" defaultValue={s.config.sla[p]} disabled={!editable} onBlur={e => upd(c => { c.sla[p] = Number(e.target.value) })} /></Field>)}</div></Card>
        <Card title="Waiting-list scoring" className="lg:col-span-2"><div className="grid sm:grid-cols-3 lg:grid-cols-7 gap-3">{(Object.keys(s.config.scoring) as (keyof Config['scoring'])[]).map(k => <Field key={k} label={k.replace(/([A-Z])/g, ' $1').toLowerCase()}><Input type="number" defaultValue={s.config.scoring[k]} disabled={!editable} onBlur={e => upd(c => { c.scoring[k] = Number(e.target.value); E.rescore(getState()) }, 'Scoring weights changed; queue re-scored.')} /></Field>)}</div></Card>
      </div>}
      {tab === 'roles' && <Card title="Users and roles">
        <Table head={['User', 'Role', 'Office', 'Can do']}>
          {s.users.filter(u => u.id !== 'u0').map(u => <tr key={u.id}><Td>{u.name}</Td><Td>{u.role}</Td><Td>{u.office}</Td><Td className="text-xs text-slate-600">{(['allocate', 'override', 'bill', 'receipt', 'writeoff', 'maint', 'maintApprove', 'sales', 'salesApprove', 'lease', 'config'] as E.Perm[]).filter(p => E.permRoles(p).includes(u.role)).map(p => ({ allocate: 'allocate', override: 'queue override', bill: 'billing and reminders', receipt: 'receipts', writeoff: 'write-offs', maint: 'repairs', maintApprove: 'approve repairs', sales: 'sales', salesApprove: 'approve prices', lease: 'leases', config: 'settings' })[p]).join(', ')}</Td></tr>)}
        </Table>
        <p className="text-xs text-slate-500 mt-2">Separation of duties: the officer who bills cannot receipt or write off. Production adds two-factor sign-in through the identity provider.</p>
      </Card>}
      {tab === 'data' && <Card title="Demo data">
        <p className="text-sm text-slate-600">The prototype keeps its data in this browser. Reset to start again from the seeded sample, or copy the data as JSON to share a scenario.</p>
        <div className="flex gap-2 mt-3"><Btn kind="danger" onClick={resetDemo}>Reset to sample data</Btn><CopyBtn label="Copy data as JSON" text={JSON.stringify(s)} /></div>
      </Card>}
    </>
  )
}
