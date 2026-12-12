import { useState } from 'react'
import { Home, Wallet, FileText, Wrench, Bell, LogOut, ListOrdered, Building2, Download, Smartphone } from 'lucide-react'
import { DashboardTab, AlertsTab, HousesTab, useUnread, type Tab, type ApplyPreset } from './TenantPortal'

// The Android app is built by .github/workflows/pages.yml and published next to the site.
export const APK_URL = './MHC-Tenant.apk'
export const APK_RELEASE_URL = 'https://github.com/ekbn79/MHC/releases/tag/android-latest'
function Toasts() {
  const ui = useUi()
  return <div className="fixed bottom-20 inset-x-4 z-[60] space-y-2" aria-live="polite">{ui.toasts.map(t => <div key={t.id} className={cx('rounded-lg px-4 py-3 text-sm shadow-lg', t.kind === 'ok' ? 'bg-[#0f1b2d] text-white' : 'bg-flag text-white')}>{t.text}</div>)}</div>
}
import { useStore, act, getState, useUi } from '../store/store'
import * as E from '../store/engine'
import { PageHeader, Card, Note, Select, cx } from '../components/ui'
import { statement } from '../components/Drawers'
import { mwk, fmtDate, fmtDateTime } from '../lib/format'
import { REPAIR_CATEGORIES } from '../data/defaults'
import { mockRegistry } from '../integrations/adapters'

export default function TenantApp({ standalone = false }: { standalone?: boolean }) {
  const s = useStore()
  const [phone, setPhone] = useState(''); const [stage, setStage] = useState<'phone' | 'otp' | 'in' | 'apply' | 'houses'>(() => location.hash.startsWith('#tenant-app/houses') ? 'houses' : 'phone')
  const [preset, setPreset] = useState<ApplyPreset | undefined>()
  const [otp, setOtp] = useState(''); const [code, setCode] = useState(''); const [err, setErr] = useState('')
  const [tab, setTab] = useState<Tab>('home')
  const person = s.persons.find(p => p.phone === phone)
  const lease = s.leases.find(l => l.personId === person?.id && l.status !== 'Ended')
  const unread = useUnread(stage === 'in' ? person : undefined, lease)
  const sendOtp = () => {
    const p = s.persons.find(x => x.phone === phone.replace(/\s/g, ''))
    if (!p) { setStage('apply'); return }
    const c = String(Math.floor(100000 + Math.random() * 900000)); setOtp(c)
    act(st => E.message(st, { person: st.persons.find(x => x.id === p.id), template: 'otp', vars: { otp: c }, channels: ['SMS'] }))
    setStage('otp'); setErr('')
  }
  const demo = s.leases.filter(l => l.status === 'Active').slice(0, 6).map(l => s.persons.find(p => p.id === l.personId)!)
  const phoneUi = (
      <div className={standalone ? 'bg-white h-[100dvh] flex flex-col' : 'rounded-[2.1rem] bg-white overflow-hidden h-[720px] flex flex-col'}>
        <div className={cx('bg-[#0f1b2d] text-white px-5 pb-4', standalone ? 'pt-[max(1.25rem,env(safe-area-inset-top))]' : 'pt-5')}>
          <div className="flex items-center justify-between"><div className="font-bold">MHC Tenant</div>{stage === 'in' && <div className="flex items-center gap-4"><button aria-label={`Notifications, ${unread} unread`} className="relative" onClick={() => setTab('alerts')}><Bell size={19} />{unread > 0 && <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-flag text-[10px] font-bold grid place-items-center">{unread}</span>}</button><button aria-label="Sign out" onClick={() => { setStage('phone'); setPhone(''); setCode('') }}><LogOut size={18} /></button></div>}{stage === 'houses' && <button className="text-[13px] underline" onClick={() => setStage('phone')}>Sign in</button>}</div>
          {stage === 'in' && person && <div className="text-[13px] text-slate-300 mt-1">{person.name}{lease && <> · Acc {lease.accNo}</>}</div>}
        </div>
        <div className="flex-1 overflow-y-auto p-4 text-[15px]">
          {stage === 'phone' && <div className="space-y-3 pt-6">
            <h2 className="text-xl font-bold">Sign in</h2>
            <p className="text-sm text-slate-600">Enter the phone number on your MHC account. We will send a one-time PIN.</p>
            <input className="w-full rounded-xl border border-slate-300 px-3 py-3" inputMode="tel" placeholder="0999 123 456" value={phone} onChange={e => setPhone(e.target.value)} aria-label="Phone number" />
            <button onClick={sendOtp} disabled={phone.replace(/\D/g, '').length < 10} className="w-full rounded-xl bg-brand-600 text-white py-3 font-semibold disabled:opacity-50">Send PIN</button>
            <button onClick={() => { setPreset(undefined); setStage('apply') }} className="w-full rounded-xl ring-1 ring-slate-300 py-3 font-medium">New here? Apply for a house</button>
            <button onClick={() => setStage('houses')} className="w-full rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 ring-1 ring-amber-200 p-4 text-left flex gap-3 items-center"><Building2 className="text-amber-700 shrink-0" /><div><div className="font-semibold">Browse vacant houses</div><div className="text-[13px] text-slate-600">{s.units.filter(u => u.status === 'Vacant' && u.kind !== 'Plot').length} MHC houses and flats to rent now, plus houses for sale.</div></div></button>
            {standalone && <label className="block rounded-xl bg-slate-50 p-3 text-[13px] text-slate-600">Demo: try it as a sample tenant<select aria-label="Sample tenant" className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 bg-white" value="" onChange={e => setPhone(e.target.value)}><option value="">Choose a tenant…</option>{demo.map(p => <option key={p.id} value={p.phone}>{p.name} · {p.phone}</option>)}</select></label>}
            {!standalone && <a href={APK_URL} className="flex items-center gap-3 rounded-2xl bg-[#0f1b2d] text-white p-3.5"><Download size={20} className="shrink-0" /><div><div className="font-semibold text-[14px]">Get the Android app</div><div className="text-[12px] text-slate-300">Download the APK and install it on your phone</div></div></a>}
          </div>}
          {stage === 'otp' && <div className="space-y-3 pt-6">
            <h2 className="text-xl font-bold">Enter PIN</h2>
            <p className="text-sm text-slate-600">Sent by SMS to {phone}. (In this demo it is <b className="font-mono">{otp}</b>, also shown in the SMS log.)</p>
            <input className="w-full rounded-xl border border-slate-300 px-3 py-3 text-center text-2xl tracking-[0.4em] font-mono" inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value)} aria-label="One-time PIN" />
            {err && <p className="text-sm text-flag">{err}</p>}
            <button onClick={() => code === otp ? (setStage('in'), setTab('home'), act(st => E.audit(st, 'Tenant app sign-in', phone, 'OTP verified'))) : setErr('That PIN is not right. Try again.')} className="w-full rounded-xl bg-brand-600 text-white py-3 font-semibold">Verify</button>
          </div>}
          {stage === 'apply' && <ApplyForm phone={phone} preset={preset} onDone={() => setStage('phone')} />}
          {stage === 'houses' && <HousesTab onApply={p => { setPreset(p); setStage('apply') }} />}
          {stage === 'in' && person && <>
            {tab === 'home' && (lease ? <DashboardTab person={person} lease={lease} go={setTab} /> : <HomeTab personId={person.id} />)}
            {tab === 'pay' && lease && <PayTab accNo={lease.accNo} phone={phone} done={() => setTab('home')} />}
            {tab === 'statement' && lease && <StatementTab accNo={lease.accNo} />}
            {tab === 'repairs' && lease && <RepairsTab leaseId={lease.id} />}
            {tab === 'docs' && lease && <DocsTab leaseId={lease.id} />}
            {tab === 'alerts' && <AlertsTab person={person} lease={lease} go={setTab} />}
            {tab === 'houses' && <HousesTab signedIn={!!lease} />}
            {!lease && !['home', 'alerts', 'houses'].includes(tab) && <p className="text-sm text-slate-600">You do not have a tenancy yet.</p>}
          </>}
        </div>
        {stage === 'in' && <nav className="grid grid-cols-6 border-t border-slate-200 text-[10px] pb-[env(safe-area-inset-bottom)]">
          {([['home', Home, 'Home'], ['pay', Wallet, 'Pay'], ['statement', ListOrdered, 'Statement'], ['repairs', Wrench, 'Repairs'], ['houses', Building2, 'Houses'], ['alerts', Bell, 'Alerts']] as const).map(([id, I, l]) => <button key={id} onClick={() => setTab(id)} className={cx('relative flex flex-col items-center gap-0.5 py-2.5', tab === id ? 'text-brand-600 font-semibold' : 'text-slate-500')}><I size={19} />{l}{id === 'alerts' && unread > 0 && <span className="absolute top-1.5 right-[22%] size-2 rounded-full bg-flag" />}</button>)}
        </nav>}
      </div>
  )
  if (standalone) return <>{phoneUi}<Toasts /></>
  return (
    <>
      <PageHeader title="Tenant mobile app and web portal" sub="The same functions as USSD plus documents, photos for repairs and push notifications. Sign-in is by phone number and a one-time PIN sent by SMS." />
      <div className="grid lg:grid-cols-[400px_minmax(0,1fr)] gap-6 items-start">
        <div className="mx-auto w-[370px] max-w-full rounded-[2.6rem] bg-[#111] p-3 shadow-2xl">
          {phoneUi}
        </div>
        <div className="space-y-4">
          <Card title="Try it as a tenant">
            <p className="text-sm text-slate-600 mb-2">Pick a tenant to fill in their phone number, then press Send PIN.</p>
            <Select value="" onChange={e => { setPhone(e.target.value); setStage('phone') }}><option value="">Choose a tenant…</option>{demo.map(p => <option key={p.id} value={p.phone}>{p.name} · {p.phone}</option>)}</Select>
            <div className="mt-3"><Note>A phone number that is not on file opens the application form, which runs the same NRIS check as the counter.</Note></div>
          </Card>
          <Card title={<span className="flex items-center gap-2"><Smartphone size={17} />Install on Android</span>}>
            <p className="text-sm text-slate-700">The tenant app is also packaged as an Android app. It opens straight into this tenant app, with the vacant houses page, and keeps its own sample data on the phone.</p>
            <div className="flex flex-wrap gap-2 mt-3"><a href={APK_URL} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 text-white px-3 py-2 text-sm font-semibold"><Download size={16} />Download APK</a><a href={APK_RELEASE_URL} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-lg ring-1 ring-slate-300 px-3 py-2 text-sm">Release page</a></div>
            <ol className="text-[13px] list-decimal ml-5 mt-3 space-y-0.5 text-slate-600"><li>Open the download on an Android phone (Android 8 or later).</li><li>When asked, allow your browser or Files app to install unknown apps.</li><li>Open <b>MHC Tenant</b> and pick a sample tenant on the sign-in screen.</li></ol>
            <div className="mt-3"><Note tone="warn">Demo build signed with a test key, not from Google Play. Android may warn that the app is from an unknown developer.</Note></div>
          </Card>
          <Card title="What the app does">
            <ul className="text-sm list-disc ml-5 space-y-1 text-slate-700"><li><b>Dashboard</b>: amount due with an up-to-date / due / overdue status, alerts, rent and payment totals, a 6-month billed vs paid chart, open repairs and the tenant's house.</li><li><b>Notifications and alerts</b>: rent due and overdue, payments received, payment plan and repair updates, estate announcements, plus the SMS and email history and alert settings. The bell shows the unread count.</li><li><b>Vacant houses</b>: a public advertising page of vacant MHC houses and flats to rent and houses for sale, with filters and an Apply button that starts an application for that estate. <a className="text-brand-700 underline" href="#tenant-app/houses" onClick={() => { setStage('houses') }}>Open it without signing in</a>.</li></ul>
          </Card>
          <Card title="Built for production as">
            <ul className="text-sm list-disc ml-5 space-y-1 text-slate-700"><li>A progressive web app from the same React code, plus Android and iOS builds (Capacitor or React Native) for app-store distribution.</li><li>Push notifications through Firebase Cloud Messaging.</li><li>Photo upload straight from the phone camera into the document store.</li></ul>
          </Card>
        </div>
      </div>
    </>
  )
}

function HomeTab({ personId }: { personId: string }) {
  const s = useStore()
  const app = s.applications.filter(a => a.personId === personId).pop()
  return <div className="space-y-3"><h2 className="text-lg font-bold">Your application</h2>{app ? <div className="rounded-2xl bg-slate-50 p-4"><div className="text-sm text-slate-500">{app.ref}</div><div className="text-xl font-bold mt-1">{app.status}</div>{app.status === 'Waiting' && <div className="text-sm mt-1">Position {E.queuePosition(s, app.id)} for {s.estates.find(e => e.id === app.estateId)?.name}</div>}{app.status === 'Offered' && <OfferBox appId={app.id} />}</div> : <p className="text-sm">No application found.</p>}</div>
}
function OfferBox({ appId }: { appId: string }) {
  const s = useStore(); const a = s.applications.find(x => x.id === appId)!; const u = s.units.find(x => x.id === a.offeredUnitId)!
  return <div className="mt-3 space-y-2"><p className="text-sm">You are offered <b>{E.unitLabel(s, u.id)}</b> at {mwk(u.monthlyRent)} a month.</p><button className="w-full rounded-xl bg-brand-600 text-white py-2.5 font-semibold" onClick={() => act(st => E.acceptOffer(st, appId), 'Offer accepted. MHC will contact you to sign the lease.')}>Accept offer</button></div>
}

function PayTab({ accNo, phone, done }: { accNo: string; phone: string; done: () => void }) {
  const s = useStore(); const due = Math.max(0, E.balance(s, accNo))
  const [amt, setAmt] = useState(String(due || '')); const [w, setW] = useState<'Airtel Money' | 'TNM Mpamba'>(phone.startsWith('099') ? 'Airtel Money' : 'TNM Mpamba'); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  return <div className="space-y-3">
    <h2 className="text-lg font-bold">Pay rent</h2>
    <label className="block text-sm">Amount (MWK)<input className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-lg num" inputMode="numeric" value={amt} onChange={e => setAmt(e.target.value.replace(/\D/g, ''))} /></label>
    <div className="grid grid-cols-2 gap-2">{(['Airtel Money', 'TNM Mpamba'] as const).map(x => <button key={x} onClick={() => setW(x)} className={cx('rounded-xl py-3 text-sm font-semibold ring-1', w === x ? (x === 'Airtel Money' ? 'bg-red-600 text-white ring-red-600' : 'bg-green-700 text-white ring-green-700') : 'ring-slate-300')}>{x}</button>)}</div>
    <p className="text-[13px] text-slate-600">A payment prompt goes to {phone}. Approve it with your wallet PIN.</p>
    <button disabled={busy || !Number(amt)} onClick={() => { setBusy(true); setMsg(`Waiting for you to approve on ${w}…`); setTimeout(() => { const r = act(st => E.mobilePush(st, w, phone, Number(amt), accNo)); setBusy(false); setMsg(r ? `Paid. Receipt ${r.receiptNo}. New balance ${mwk(Math.max(0, E.balance(getState(), accNo)))}.` : '') }, 1400) }} className="w-full rounded-xl bg-brand-600 text-white py-3 font-semibold disabled:opacity-50">{busy ? 'Processing…' : `Pay ${mwk(Number(amt) || 0)}`}</button>
    {msg && <div className="rounded-xl bg-emerald-50 text-emerald-800 p-3 text-sm">{msg}{!busy && <button className="block underline mt-1" onClick={done}>Back to home</button>}</div>}
  </div>
}
function StatementTab({ accNo }: { accNo: string }) {
  const s = useStore(); const rows = statement(s, accNo).reverse().slice(0, 20)
  return <div><h2 className="text-lg font-bold mb-2">Statement</h2><ul className="divide-y divide-slate-100">{rows.map(t => <li key={t.id} className="py-2 flex justify-between gap-2 text-sm"><div><div>{t.description}</div><div className="text-xs text-slate-500">{fmtDate(t.date)}</div></div><div className={cx('num font-medium', t.credit ? 'text-emerald-700' : '')}>{t.credit ? '−' + E.mwkPlain(t.credit) : E.mwkPlain(t.debit)}</div></li>)}</ul></div>
}
function RepairsTab({ leaseId }: { leaseId: string }) {
  const s = useStore(); const l = s.leases.find(x => x.id === leaseId)!; const p = s.persons.find(x => x.id === l.personId)!
  const items = s.maintenance.filter(m => m.unitId === l.unitId)
  const [cat, setCat] = useState(REPAIR_CATEGORIES[0]); const [desc, setDesc] = useState(''); const [photo, setPhoto] = useState<File | null>(null)
  const submit = () => {
    const m = act(st => E.createMaintenance(st, { unitId: l.unitId, accNo: l.accNo, category: cat, description: desc, priority: ['Roof leak', 'Electrical', 'Plumbing / water'].includes(cat) ? 'Urgent' : cat === 'Doors and windows' ? 'Emergency' : 'Routine', channel: 'Mobile app', reportedBy: p.name }), r => `${r.ref} logged.`)
    if (m && photo) { const rd = new FileReader(); rd.onload = () => act(st => E.addDoc(st, { ownerType: 'maintenance', ownerId: m.id, name: photo.name, category: 'Photo', mime: photo.type, size: photo.size, dataUrl: photo.size < 400000 ? String(rd.result) : undefined, text: `photo ${m.ref} ${cat}` })); rd.readAsDataURL(photo) }
    if (m) { setDesc(''); setPhoto(null) }
  }
  return <div className="space-y-4">
    <h2 className="text-lg font-bold">Repairs</h2>
    <div className="rounded-2xl ring-1 ring-slate-200 p-3 space-y-2">
      <select className="w-full rounded-xl border border-slate-300 px-3 py-2.5" value={cat} onChange={e => setCat(e.target.value)} aria-label="Problem">{REPAIR_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
      <textarea className="w-full rounded-xl border border-slate-300 px-3 py-2" rows={3} placeholder="What is wrong?" value={desc} onChange={e => setDesc(e.target.value)} aria-label="Description" />
      <label className="block text-sm text-brand-700 font-medium cursor-pointer">{photo ? `Photo: ${photo.name}` : '+ Add a photo'}<input type="file" accept="image/*" className="sr-only" onChange={e => setPhoto(e.target.files?.[0] || null)} /></label>
      <button onClick={submit} className="w-full rounded-xl bg-brand-600 text-white py-2.5 font-semibold">Send request</button>
    </div>
    <ul className="space-y-2">{items.map(m => <li key={m.id} className="rounded-xl bg-slate-50 p-3 text-sm"><div className="flex justify-between"><b>{m.category}</b><span className="text-xs">{m.status}</span></div><div className="text-xs text-slate-500">{m.ref} · target {fmtDate(m.slaDue)}</div>{m.status === 'Completed' && <button className="mt-2 text-brand-700 underline text-sm" onClick={() => act(st => { const u = st.users.find(x => x.role === 'Maintenance officer')!; const prev = st.currentUserId; st.currentUserId = u.id; try { E.advanceMaintenance(st, m.id, { to: 'Closed', rating: 5, note: 'Tenant confirmed in app, rated 5/5' }) } finally { st.currentUserId = prev } }, 'Thank you. Repair confirmed and closed.')}>Confirm it is fixed (rate 5/5)</button>}</li>)}</ul>
  </div>
}
function DocsTab({ leaseId }: { leaseId: string }) {
  const s = useStore(); const docs = s.docs.filter(d => d.ownerType === 'lease' && d.ownerId === leaseId)
  return <div><h2 className="text-lg font-bold mb-2">Documents</h2><ul className="divide-y divide-slate-100">{docs.map(d => <li key={d.id} className="py-2.5 flex gap-3 items-center"><FileText size={18} className="text-slate-400" /><div className="min-w-0"><div className="text-sm font-medium truncate">{d.name}</div><div className="text-xs text-slate-500">{fmtDate(d.uploadedAt)}</div></div></li>)}</ul><p className="text-xs text-slate-500 mt-3">Open any of these as staff from the account's documents panel.</p></div>
}
function ApplyForm({ phone, preset, onDone }: { phone: string; preset?: ApplyPreset; onDone: () => void }) {
  const s = useStore()
  const sample = [...mockRegistry.entries()].find(([id]) => !s.persons.some(p => p.nationalId === id))
  const [f, setF] = useState({ nationalId: '', name: '', dob: '', phone, estateId: preset?.estateId || s.estates[0].id, household: '3', income: 'Middle', consent: false })
  const [done, setDone] = useState('')
  if (done) return <div className="pt-6 space-y-3"><h2 className="text-xl font-bold">Thank you</h2><p className="text-sm">{done}</p><button className="w-full rounded-xl ring-1 ring-slate-300 py-3" onClick={onDone}>Back</button></div>
  return <div className="space-y-2.5">
    <h2 className="text-xl font-bold">Apply for a house</h2>
    {preset && <p className="rounded-xl bg-sky-50 text-sky-900 p-2.5 text-[13px]">Applying after viewing <b>{preset.label}</b>. You join the waiting list for a {preset.bedrooms ? `${preset.bedrooms}-bedroom ` : ''}{preset.kind.toLowerCase()} in this estate.</p>}
    {sample && <button className="text-xs text-brand-700 underline" onClick={() => setF({ ...f, nationalId: sample[0], name: sample[1].name, dob: sample[1].dob, phone: f.phone || '0995550101' })}>Fill with a sample person from the mock register</button>}
    {([['nationalId', 'National ID number'], ['name', 'Full name as on ID'], ['dob', 'Date of birth (YYYY-MM-DD)'], ['phone', 'Phone']] as const).map(([k, l]) => <input key={k} aria-label={l} placeholder={l} className="w-full rounded-xl border border-slate-300 px-3 py-2.5" value={f[k]} onChange={e => setF({ ...f, [k]: k === 'nationalId' ? e.target.value.toUpperCase() : e.target.value })} />)}
    <select aria-label="Estate" className="w-full rounded-xl border border-slate-300 px-3 py-2.5" value={f.estateId} onChange={e => setF({ ...f, estateId: e.target.value })}>{s.estates.map(e => <option key={e.id} value={e.id}>{e.name}, {e.city}</option>)}</select>
    <div className="grid grid-cols-2 gap-2"><select aria-label="Income band" className="rounded-xl border border-slate-300 px-3 py-2.5" value={f.income} onChange={e => setF({ ...f, income: e.target.value })}><option>Low</option><option>Middle</option><option>High</option></select><input aria-label="Household size" className="rounded-xl border border-slate-300 px-3 py-2.5" value={f.household} onChange={e => setF({ ...f, household: e.target.value })} /></div>
    <label className="flex gap-2 text-[13px]"><input type="checkbox" checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} />I agree that MHC may check my national ID with NRB.</label>
    <button className="w-full rounded-xl bg-brand-600 text-white py-3 font-semibold" onClick={() => { const r = act(st => E.createApplication(st, { nationalId: f.nationalId, name: f.name, dob: f.dob, gender: 'F', phone: f.phone.replace(/\s/g, ''), email: '', language: 'en', employer: '', estateId: f.estateId, kind: preset?.kind || 'House', bedrooms: preset?.bedrooms || 2, incomeBand: f.income as 'Middle', household: Number(f.household) || 1, employerScheme: false, channel: 'Mobile app', consent: f.consent })); if (r) setDone(r.result.status === 'Verified' ? `Application ${r.app.ref} received and your ID is verified. You are number ${E.queuePosition(getState(), r.app.id)} on the waiting list. You can now sign in with this phone number to track it.` : r.result.status === 'Unavailable' ? `Application ${r.app.ref} received. We will verify your ID shortly and send an SMS.` : `We could not accept the application: ${r.result.reason}`) }}>Submit application</button>
    <button className="w-full py-2 text-sm" onClick={onDone}>Cancel</button>
  </div>
}
