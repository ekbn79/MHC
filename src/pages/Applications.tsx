import { useState } from 'react'
import { useStore, open, act } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Badge, Link, Select, Input, Btn, Modal, Field, Note, Tabs, KV } from '../components/ui'
import { mwk, fmtDate } from '../lib/format'
import type { Application, UnitKind } from '../lib/types'
import { districtOfCity } from '../data/languages'
import { mockRegistry } from '../integrations/adapters'

export default function Applications() {
  const s = useStore()
  const [tab, setTab] = useState<'queue' | 'all' | 'new' | 'rules'>('queue')
  const [estate, setEstate] = useState('all')
  const [offerFor, setOfferFor] = useState<Application | null>(null)
  const q = E.queue(s).filter(a => estate === 'all' || a.estateId === estate)
  const pending = s.applications.filter(a => a.status === 'Pending verification')
  const offered = s.applications.filter(a => a.status === 'Offered')
  const person = (id: string) => s.persons.find(p => p.id === id)!
  const est = (id: string) => s.estates.find(e => e.id === id)!
  return (
    <>
      <PageHeader title="Applications and allocation" sub="Applications come from the app, USSD, web portal or counter. The national ID is checked against NRIS before an application joins the queue, and offers follow the published scoring rules." actions={<Btn onClick={() => setTab('new')}>New application</Btn>} />
      {pending.length > 0 && <div className="mb-4"><Note tone="warn">{pending.length} applications are pending national ID verification because NRIS was unavailable. <button className="underline font-medium" onClick={() => act(st => E.reverifyPending(st), n => `${n} applications verified and added to the queue.`)}>Re-check now</button> (the system also re-checks automatically every hour).</Note></div>}
      {offered.length > 0 && <Card title="Open offers" className="mb-4">
        <Table head={['Ref', 'Applicant', 'Unit offered', 'Rent', 'Actions']}>
          {offered.map(a => { const u = s.units.find(x => x.id === a.offeredUnitId)!; return <tr key={a.id}><Td>{a.ref}</Td><Td><Link onClick={() => open({ type: 'person', id: a.personId })}>{person(a.personId).name}</Link></Td><Td>{E.unitLabel(s, u.id)}</Td><Td right>{mwk(u.monthlyRent)}</Td><Td><div className="flex gap-2"><Btn size="sm" onClick={() => { const l = act(st => E.acceptOffer(st, a.id), 'Offer accepted. Draft lease created; open the account to e-sign.'); if (l) open({ type: 'account', id: l.accNo }) }}>Applicant accepts</Btn><Btn size="sm" kind="secondary" onClick={() => act(st => E.declineOffer(st, a.id), 'Offer declined; applicant back in the queue.')}>Declines</Btn></div></Td></tr> })}
        </Table>
      </Card>}
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'queue', label: `Waiting list (${E.queue(s).length})` }, { id: 'all', label: `All applications (${s.applications.length})` }, { id: 'new', label: 'New application' }, { id: 'rules', label: 'Scoring rules' }]} />
      {tab === 'queue' && <Card title="Queue in score order" actions={<Select value={estate} onChange={e => setEstate(e.target.value)} className="!min-h-8 !py-1 w-44 text-[13px]"><option value="all">All estates</option>{s.estates.map(e => <option key={e.id} value={e.id}>{e.name} ({s.units.filter(u => u.estateId === e.id && u.status === 'Vacant').length} vacant)</option>)}</Select>}>
        <Table head={['Pos.', 'Ref', 'Applicant', 'Estate wanted', 'Need', 'Income', 'Household', 'Applied', 'Score', '']}>
          {q.map(a => <tr key={a.id}><Td right>{E.queuePosition(s, a.id)}</Td><Td>{a.ref}</Td><Td><Link onClick={() => open({ type: 'person', id: a.personId })}>{person(a.personId).name}</Link><div className="text-xs text-slate-500">{a.channel}</div></Td><Td>{est(a.estateId).name}</Td><Td>{a.kind} {a.bedrooms}-bed</Td><Td>{a.incomeBand}</Td><Td right>{a.household}</Td><Td>{fmtDate(a.appliedAt)}</Td><Td right><b>{a.score}</b></Td><Td><Btn size="sm" kind="secondary" onClick={() => setOfferFor(a)}>Offer unit</Btn></Td></tr>)}
        </Table>
        <p className="text-xs text-slate-500 mt-3">Position is within the estate the applicant asked for. Ties go to the earlier application date.</p>
      </Card>}
      {tab === 'all' && <Card>
        <Table head={['Ref', 'Applicant', 'National ID', 'NRIS', 'Estate', 'Channel', 'Applied', 'Status', 'Notes']}>
          {[...s.applications].reverse().map(a => { const p = person(a.personId); return <tr key={a.id}><Td>{a.ref}</Td><Td><Link onClick={() => open({ type: 'person', id: p.id })}>{p.name}</Link></Td><Td className="font-mono text-xs">{p.nationalId}</Td><Td><Badge>{p.nrisStatus}</Badge></Td><Td>{est(a.estateId).name}</Td><Td>{a.channel}</Td><Td>{fmtDate(a.appliedAt)}</Td><Td><Badge>{a.status}</Badge></Td><Td className="text-xs text-slate-600 max-w-60">{a.overrideReason ? `Override: ${a.overrideReason} (${a.approvedBy})` : a.notes}</Td></tr> })}
        </Table>
      </Card>}
      {tab === 'new' && <NewApplication onDone={() => setTab('queue')} />}
      {tab === 'rules' && <Card title="Published scoring rules">
        <KV items={[['Low income band', `${s.config.scoring.incomeLow} points`], ['Middle income band', `${s.config.scoring.incomeMiddle} points`], ['High income band', `${s.config.scoring.incomeHigh} points`], ['Each household member', `${s.config.scoring.perHouseholdMember} points (up to ${s.config.scoring.maxHousehold} members)`], ['Each month on the list', `${s.config.scoring.perMonthWaiting} point`], ['Employer housing scheme', `${s.config.scoring.employerScheme} points`]]} />
        <p className="text-sm text-slate-600 mt-3">Offers go to the highest score for the estate when a unit falls vacant. An out-of-order offer needs a written reason and a second approval by a Manager, and is logged in the audit trail. Weights are set on the Settings screen.</p>
      </Card>}
      {offerFor && <OfferModal app={offerFor} onClose={() => setOfferFor(null)} />}
    </>
  )
}

function OfferModal({ app, onClose }: { app: Application; onClose: () => void }) {
  const s = useStore()
  const vacant = s.units.filter(u => u.status === 'Vacant' && u.kind !== 'Plot' && (u.estateId === app.estateId))
  const others = s.units.filter(u => u.status === 'Vacant' && u.kind !== 'Plot' && u.estateId !== app.estateId)
  const [unit, setUnit] = useState(vacant[0]?.id || ''); const [reason, setReason] = useState('')
  const top = E.queue(s).filter(a => a.estateId === app.estateId)[0]
  const outOfOrder = top && top.id !== app.id
  return <Modal title={`Offer a unit to ${app.ref}`} onClose={onClose} footer={<><Btn kind="secondary" onClick={onClose}>Cancel</Btn><Btn disabled={!unit} onClick={() => { if (act(st => E.offerUnit(st, app.id, unit, reason), 'Offer sent by SMS, email and app notification.') !== undefined) onClose() }}>Send offer</Btn></>}>
    <div className="grid gap-3">
      <Field label="Vacant unit"><Select value={unit} onChange={e => setUnit(e.target.value)}>{vacant.length === 0 && <option value="">No vacant units in this estate</option>}{vacant.map(u => <option key={u.id} value={u.id}>{u.mhcNo} · {u.kind} {u.bedrooms}-bed · {mwk(u.monthlyRent)}</option>)}<optgroup label="Other estates">{others.map(u => <option key={u.id} value={u.id}>{u.mhcNo} · {u.kind} · {mwk(u.monthlyRent)}</option>)}</optgroup></Select></Field>
      {outOfOrder && <><Note tone="warn">{top.ref} ({s.persons.find(p => p.id === top.personId)?.name}, score {top.score}) is ahead in the queue. This offer is out of order: it needs a reason and must be made by a Manager as the second approver.</Note><Field label="Reason for override"><Input value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. medical need, ground-floor unit required" /></Field></>}
    </div>
  </Modal>
}

function NewApplication({ onDone }: { onDone: () => void }) {
  const s = useStore()
  const demo = [...mockRegistry.entries()].filter(([id]) => !s.persons.some(p => p.nationalId === id)).slice(0, 5)
  const districtLang = (estateId: string) => { const e = s.estates.find(x => x.id === estateId); return e ? districtOfCity(e.city) : undefined }
  const blank = { nationalId: '', name: '', dob: '', gender: 'F' as 'F' | 'M', phone: '', email: '', language: (districtLang(s.estates[0].id)?.lang || 'en') as 'en' | 'ny', langAuto: true, employer: '', estateId: s.estates[0].id, kind: 'House' as UnitKind, bedrooms: 2, incomeBand: 'Middle' as 'Low' | 'Middle' | 'High', household: 4, employerScheme: false, channel: 'Office' as const, consent: false }
  const [f, setF] = useState(blank)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = () => { const { langAuto: _auto, ...inp } = f; const r = act(st => E.createApplication(st, { ...inp, bedrooms: Number(f.bedrooms), household: Number(f.household) }), r => r.result.status === 'Verified' ? `${r.app.ref} accepted. NRIS verified. Queue position ${E.queuePosition(s, r.app.id) || 'updated'}.` : r.result.status === 'Unavailable' ? `${r.app.ref} saved as pending verification (NRIS unavailable).` : `${r.app.ref} rejected: ${r.result.reason}`); if (r) { setF(blank); onDone() } }
  return <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
    <Card title="Application at the counter">
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="National ID number" hint="8 letters or digits, as on the national ID card"><Input value={f.nationalId} onChange={e => setF({ ...f, nationalId: e.target.value.toUpperCase() })} maxLength={8} /></Field>
        <Field label="Full name (as on ID)"><Input value={f.name} onChange={set('name')} /></Field>
        <Field label="Date of birth"><Input type="date" value={f.dob} onChange={set('dob')} /></Field>
        <Field label="Sex"><Select value={f.gender} onChange={set('gender')}><option value="F">Female</option><option value="M">Male</option></Select></Field>
        <Field label="Mobile number"><Input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="0999 123 456" /></Field>
        <Field label="Email (optional)"><Input value={f.email} onChange={set('email')} /></Field>
        <Field label="Employer"><Input value={f.employer} onChange={set('employer')} /></Field>
        <Field label="Message language" hint={f.langAuto ? `Detected from the estate's district (${districtLang(f.estateId)?.name || 'unknown'}). Change it if the applicant prefers another.` : undefined}><Select value={f.language} onChange={e => setF({ ...f, language: e.target.value as 'en' | 'ny', langAuto: false })}><option value="en">English</option><option value="ny">Chichewa</option></Select></Field>
        <Field label="Estate wanted"><Select value={f.estateId} onChange={e => { const d = districtLang(e.target.value); setF({ ...f, estateId: e.target.value, ...(f.langAuto && d ? { language: d.lang } : {}) }) }}>{s.estates.map(e => <option key={e.id} value={e.id}>{e.name}, {e.city}</option>)}</Select></Field>
        <Field label="Unit type and size"><div className="flex gap-2"><Select value={f.kind} onChange={set('kind')}><option>House</option><option>Flat</option></Select><Select value={f.bedrooms} onChange={set('bedrooms')}>{[1, 2, 3, 4].map(n => <option key={n} value={n}>{n} bed</option>)}</Select></div></Field>
        <Field label="Income band"><Select value={f.incomeBand} onChange={set('incomeBand')}><option>Low</option><option>Middle</option><option>High</option></Select></Field>
        <Field label="Household size"><Input type="number" min={1} max={15} value={f.household} onChange={set('household')} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={f.employerScheme} onChange={e => setF({ ...f, employerScheme: e.target.checked })} />Employer housing scheme</label>
        <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="h-5 w-5 mt-0.5" checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} />The applicant consents to MHC checking their national ID with NRB. The consent is filed in the document store.</label>
      </div>
      <div className="mt-4 flex gap-2"><Btn onClick={submit}>Verify ID and submit</Btn><Btn kind="secondary" onClick={() => setF(blank)}>Clear</Btn></div>
    </Card>
    <Card title="Try it: mock national register">
      <p className="text-sm text-slate-600 mb-2">The simulated NRIS knows these people. Use one to see a pass; change a letter of the name to see a mismatch; use any other ID to see "not found".</p>
      <ul className="space-y-2">{demo.map(([id, r]) => <li key={id}><button className="text-left w-full rounded-lg ring-1 ring-slate-200 px-3 py-2 hover:bg-slate-50" onClick={() => setF({ ...f, nationalId: id, name: r.name, dob: r.dob, phone: '0999' + id.replace(/\D/g, '').padEnd(6, '7').slice(0, 6) })}><div className="font-medium text-sm">{r.name}</div><div className="text-xs text-slate-500 font-mono">{id} · born {r.dob}</div></button></li>)}</ul>
      <p className="text-xs text-slate-500 mt-3">To simulate an NRIS outage, switch it on under Settings › Integrations behaviour.</p>
    </Card>
  </div>
}
