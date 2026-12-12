// Tenant app: home dashboard, notifications and alerts centre, and the public "vacant houses" advertising page.
import { useMemo, useState, useSyncExternalStore } from 'react'
import { AlertTriangle, BellRing, CheckCircle2, ChevronLeft, ChevronRight, FileText, Home as HomeIcon, Info, ListOrdered, MapPin, Megaphone, BedDouble, Ruler, Wrench, Wallet, Search } from 'lucide-react'
import { useStore } from '../store/store'
import * as E from '../store/engine'
import { cx } from '../components/ui'
import { mwk, fmtDate, fmtDateTime, today, parse, isoDate, daysBetween } from '../lib/format'
import { announcements } from '../data/announcements'
import type { State, Unit, Lease, Person } from '../lib/types'

export type Tab = 'home' | 'pay' | 'statement' | 'repairs' | 'docs' | 'houses' | 'alerts'

// ---------- alerts ----------
export type Tone = 'danger' | 'warn' | 'info' | 'good'
export interface Alert { id: string; tone: Tone; title: string; body: string; at: string; go?: Tab; kind: 'Rent' | 'Payment' | 'Repair' | 'Announcement' | 'Application' }

/** Next rent due date on or after today (config.dueDay of this or next month). */
export function dueDate(s: State, from = today()) {
  const d = parse(from); const day = s.config.dueDay
  const thisMonth = new Date(d.getFullYear(), d.getMonth(), day)
  return isoDate(d.getDate() <= day ? thisMonth : new Date(d.getFullYear(), d.getMonth() + 1, day))
}
/** Days since the last missed due date, or 0 when the account is clear. */
export function daysLate(s: State, accNo: string) {
  if (E.balance(s, accNo) <= 0) return 0
  const d = parse(today()); const day = s.config.dueDay
  const lastDue = d.getDate() > day ? new Date(d.getFullYear(), d.getMonth(), day) : new Date(d.getFullYear(), d.getMonth() - 1, day)
  return Math.max(0, daysBetween(isoDate(lastDue), today()))
}

export function tenantAlerts(s: State, person: Person, lease?: Lease): Alert[] {
  const out: Alert[] = []
  const t = today() + 'T08:00'
  if (lease) {
    const bal = E.balance(s, lease.accNo); const late = daysLate(s, lease.accNo); const due = dueDate(s)
    if (bal > 0 && late > 0) out.push({ id: `rent-late-${lease.accNo}-${due}`, tone: 'danger', kind: 'Rent', title: `Rent overdue by ${late} day${late === 1 ? '' : 's'}`, body: `You owe ${mwk(bal)}. Pay now to avoid a ${s.config.penaltyPct}% penalty, or ask for a payment plan.`, at: t, go: 'pay' })
    else if (bal > 0) { const left = daysBetween(today(), due); out.push({ id: `rent-due-${lease.accNo}-${due}`, tone: left <= 7 ? 'warn' : 'info', kind: 'Rent', title: left === 0 ? 'Rent is due today' : `Rent due in ${left} day${left === 1 ? '' : 's'}`, body: `${mwk(bal)} is due on ${fmtDate(due)}.`, at: t, go: 'pay' }) }
    const lastPay = s.payments.filter(p => p.accNo === lease.accNo && (p.status === 'Matched' || p.status === 'Cleared from suspense')).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0]
    if (lastPay && daysBetween(lastPay.receivedAt, today()) <= 14) out.push({ id: `pay-${lastPay.id}`, tone: 'good', kind: 'Payment', title: 'Payment received', body: `${mwk(lastPay.amount)} via ${lastPay.channel}, receipt ${lastPay.receiptNo}. Thank you.`, at: lastPay.receivedAt, go: 'statement' })
    const plan = lease.paymentPlan
    if (plan) out.push({ id: `plan-${lease.id}-${plan.status}`, tone: plan.status === 'Rejected' ? 'warn' : plan.status === 'Approved' ? 'good' : 'info', kind: 'Payment', title: `Payment plan ${plan.status.toLowerCase()}`, body: `${plan.months} monthly instalments of ${mwk(plan.amount)}.`, at: plan.requestedAt, go: 'statement' })
    for (const m of s.maintenance.filter(x => x.unitId === lease.unitId && x.status !== 'Closed')) {
      const behind = m.status !== 'Completed' && m.slaDue < today()
      out.push({ id: `mr-${m.id}-${m.status}${behind ? '-late' : ''}`, tone: m.status === 'Completed' ? 'good' : behind ? 'warn' : 'info', kind: 'Repair', title: m.status === 'Completed' ? `Repair done: ${m.category}` : `Repair ${m.status.toLowerCase()}: ${m.category}`, body: m.status === 'Completed' ? `${m.ref} is marked complete. Please confirm it is fixed.` : behind ? `${m.ref} is past its target date of ${fmtDate(m.slaDue)}. Your estate officer has been alerted.` : `${m.ref}, target date ${fmtDate(m.slaDue)}.`, at: m.history[m.history.length - 1]?.at || m.createdAt, go: 'repairs' })
    }
  }
  const app = s.applications.filter(a => a.personId === person.id).pop()
  if (app && app.status === 'Offered') out.push({ id: `offer-${app.id}`, tone: 'good', kind: 'Application', title: 'You have a house offer', body: 'Open Home to see the house and accept the offer.', at: app.appliedAt, go: 'home' })
  const estateId = lease ? s.units.find(u => u.id === lease.unitId)?.estateId : app?.estateId
  for (const a of announcements()) if (!a.estateId || a.estateId === estateId) out.push({ id: a.id, tone: a.tone, kind: 'Announcement', title: a.title, body: a.body, at: a.at })
  const rank: Record<Tone, number> = { danger: 0, warn: 1, good: 2, info: 3 }
  return out.sort((a, b) => rank[a.tone] - rank[b.tone] || b.at.localeCompare(a.at))
}

// read/unread and notification preferences kept per person in this browser
const RKEY = 'mhc-tenant-read'; const PKEY = 'mhc-tenant-prefs'
const listeners = new Set<() => void>()
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') ?? d } catch { return d } }
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage off */ } ; listeners.forEach(f => f()) }
let version = 0
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
listeners.add(() => { version++ })
export function useReadState(personId: string) {
  useSyncExternalStore(subscribe, () => version)
  const all = load<Record<string, string[]>>(RKEY, {}); const read = new Set(all[personId] || [])
  const mark = (ids: string[]) => { const cur = load<Record<string, string[]>>(RKEY, {}); cur[personId] = [...new Set([...(cur[personId] || []), ...ids])]; save(RKEY, cur) }
  return { read, mark }
}
type Prefs = { sms: boolean; push: boolean; email: boolean; rent: boolean; repairs: boolean; news: boolean; lang: 'en' | 'ny' }
const DEF_PREFS: Prefs = { sms: true, push: true, email: false, rent: true, repairs: true, news: true, lang: 'en' }
function usePrefs(personId: string) {
  useSyncExternalStore(subscribe, () => version)
  const all = load<Record<string, Prefs>>(PKEY, {}); const p = { ...DEF_PREFS, ...(all[personId] || {}) }
  return [p, (n: Partial<Prefs>) => { const cur = load<Record<string, Prefs>>(PKEY, {}); cur[personId] = { ...p, ...n }; save(PKEY, cur) }] as const
}
export function useUnread(person?: Person, lease?: Lease) {
  const s = useStore(); const { read } = useReadState(person?.id || '-')
  const [prefs] = usePrefs(person?.id || '-')
  if (!person) return 0
  return tenantAlerts(s, person, lease).filter(a => visible(a, prefs) && !read.has(a.id)).length
}
const visible = (a: Alert, p: Prefs) => (a.kind === 'Rent' || a.kind === 'Payment' ? p.rent : a.kind === 'Repair' ? p.repairs : a.kind === 'Announcement' ? p.news : true)

const TONE: Record<Tone, { box: string; icon: typeof Info }> = {
  danger: { box: 'bg-red-50 text-red-900 ring-red-200', icon: AlertTriangle },
  warn: { box: 'bg-amber-50 text-amber-900 ring-amber-200', icon: AlertTriangle },
  info: { box: 'bg-sky-50 text-sky-900 ring-sky-200', icon: Info },
  good: { box: 'bg-emerald-50 text-emerald-900 ring-emerald-200', icon: CheckCircle2 },
}
function AlertCard({ a, unread, onOpen }: { a: Alert; unread?: boolean; onOpen?: () => void }) {
  const I = a.kind === 'Announcement' ? Megaphone : TONE[a.tone].icon
  return <button onClick={onOpen} className={cx('w-full text-left rounded-xl ring-1 p-3 flex gap-2.5', TONE[a.tone].box)}>
    <I size={18} className="shrink-0 mt-0.5" />
    <div className="min-w-0 flex-1"><div className="flex items-center gap-1.5 font-semibold text-[14px]">{a.title}{unread && <span className="size-2 rounded-full bg-flag shrink-0" aria-label="unread" />}</div><div className="text-[13px] opacity-90">{a.body}</div><div className="text-[11px] opacity-60 mt-0.5">{a.kind} · {fmtDate(a.at)}</div></div>
    {a.go && <ChevronRight size={16} className="shrink-0 self-center opacity-60" />}
  </button>
}

// ---------- dashboard ----------
export function DashboardTab({ person, lease, go }: { person: Person; lease: Lease; go: (t: Tab) => void }) {
  const s = useStore(); const { read, mark } = useReadState(person.id); const [prefs] = usePrefs(person.id)
  const accNo = lease.accNo; const bal = E.balance(s, accNo); const late = daysLate(s, accNo); const due = dueDate(s)
  const unit = s.units.find(u => u.id === lease.unitId)!; const estate = s.estates.find(e => e.id === unit.estateId)!
  const alerts = tenantAlerts(s, person, lease).filter(a => visible(a, prefs))
  const top = alerts.filter(a => !read.has(a.id)).slice(0, 2)
  const openRepairs = s.maintenance.filter(m => m.unitId === lease.unitId && m.status !== 'Closed').length
  const yearAgo = isoDate(new Date(parse(today()).getFullYear() - 1, parse(today()).getMonth(), parse(today()).getDate()))
  const paid12 = s.txns.filter(t => t.accNo === accNo && t.type === 'Payment' && t.date >= yearAgo).reduce((a, t) => a + t.credit, 0)
  const months = useMemo(() => { const d = parse(today()); return Array.from({ length: 6 }, (_, i) => { const m = new Date(d.getFullYear(), d.getMonth() - 5 + i, 1); return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}` }) }, [])
  const series = months.map(p => ({ p, billed: s.txns.filter(t => t.accNo === accNo && t.date.startsWith(p) && t.debit > 0).reduce((a, t) => a + t.debit, 0), paid: s.txns.filter(t => t.accNo === accNo && t.date.startsWith(p) && t.type === 'Payment').reduce((a, t) => a + t.credit, 0) }))
  const max = Math.max(1, ...series.flatMap(x => [x.billed, x.paid]))
  const status = bal <= 0 ? { label: 'Up to date', cls: 'bg-emerald-400/20 text-emerald-100' } : late > 0 ? { label: `Overdue ${late} days`, cls: 'bg-red-500/30 text-red-100' } : { label: `Due ${fmtDate(due)}`, cls: 'bg-amber-400/20 text-amber-100' }
  const hour = new Date().getHours()
  return <div className="space-y-4">
    <div className="text-[15px]"><span className="text-slate-500">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'},</span> <b>{person.name.split(' ')[0]}</b></div>
    <div className={cx('rounded-2xl text-white p-5', late > 0 && bal > 0 ? 'bg-gradient-to-br from-red-700 to-brand-700' : 'bg-gradient-to-br from-brand-600 to-brand-700')}>
      <div className="flex items-center justify-between"><div className="text-sm opacity-80">Amount due</div><span className={cx('text-[11px] font-semibold rounded-full px-2 py-0.5', status.cls)}>{status.label}</span></div>
      <div className="text-3xl font-bold num mt-1">{mwk(Math.max(0, bal))}</div>
      <div className="text-[13px] opacity-80 mt-1">{bal < 0 ? `In credit ${mwk(-bal)} · ` : ''}Next rent {mwk(lease.monthlyRent)} due {fmtDate(due)}</div>
      <button onClick={() => go('pay')} className="mt-4 w-full rounded-xl bg-white text-brand-700 font-semibold py-2.5">Pay now</button>
    </div>
    {top.length > 0 && <div className="space-y-2">
      <div className="flex justify-between items-center"><h3 className="font-semibold text-sm">Alerts</h3><button className="text-xs text-brand-700 underline" onClick={() => go('alerts')}>See all ({alerts.length})</button></div>
      {top.map(a => <AlertCard key={a.id} a={a} unread onOpen={() => { mark([a.id]); if (a.go) go(a.go) }} />)}
    </div>}
    <div className="grid grid-cols-2 gap-2.5 text-sm">
      <MiniStat label="Monthly rent" value={mwk(lease.monthlyRent)} />
      <MiniStat label="Paid last 12 months" value={mwk(paid12)} />
      <MiniStat label="Open repairs" value={String(openRepairs)} onClick={() => go('repairs')} />
      <MiniStat label="Unread alerts" value={String(alerts.filter(a => !read.has(a.id)).length)} onClick={() => go('alerts')} />
    </div>
    <div className="rounded-2xl ring-1 ring-slate-200 p-3">
      <div className="flex justify-between items-center mb-2"><h3 className="font-semibold text-sm">Last 6 months</h3><div className="flex gap-2 text-[11px] text-slate-500"><span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-slate-300" />Billed</span><span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-emerald-500" />Paid</span></div></div>
      <div className="flex items-end gap-2 h-24" role="img" aria-label="Billed and paid by month">
        {series.map(x => <div key={x.p} className="flex-1 flex flex-col items-center gap-1"><div className="flex items-end gap-0.5 h-20 w-full justify-center"><div className="w-2.5 rounded-t bg-slate-300" style={{ height: `${(x.billed / max) * 100}%` }} title={`Billed ${mwk(x.billed)}`} /><div className="w-2.5 rounded-t bg-emerald-500" style={{ height: `${(x.paid / max) * 100}%` }} title={`Paid ${mwk(x.paid)}`} /></div><div className="text-[10px] text-slate-500">{['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(x.p.slice(5)) - 1]}</div></div>)}
      </div>
    </div>
    <div className="rounded-2xl bg-slate-50 p-3 text-sm flex gap-3 items-center">
      <HouseArt unit={unit} className="w-16 h-12 rounded-lg shrink-0" />
      <div className="min-w-0"><div className="font-semibold">{E.unitLabel(s, unit.id)}</div><div className="text-xs text-slate-500 flex items-center gap-1"><MapPin size={12} />{estate.name}, {estate.city} · {unit.plusCode}</div></div>
    </div>
    {lease.paymentPlan && <div className="rounded-2xl bg-amber-50 p-3 text-sm">Payment plan: {lease.paymentPlan.months} × {mwk(lease.paymentPlan.amount)} ({lease.paymentPlan.status})</div>}
    <div className="grid grid-cols-4 gap-2 text-[11px] text-center">
      {([['statement', ListOrdered, 'Statement'], ['repairs', Wrench, 'Repair'], ['docs', FileText, 'Documents'], ['houses', HomeIcon, 'Vacant houses']] as const).map(([t, I, l]) => <button key={t} onClick={() => go(t)} className="rounded-xl ring-1 ring-slate-200 py-2.5 flex flex-col items-center gap-1"><I size={18} className="text-brand-600" />{l}</button>)}
    </div>
  </div>
}
const MiniStat = ({ label, value, onClick }: { label: string; value: string; onClick?: () => void }) =>
  <button onClick={onClick} disabled={!onClick} className="rounded-xl bg-slate-50 p-3 text-left disabled:cursor-default"><div className="text-[11px] text-slate-500">{label}</div><div className="font-bold num text-[15px] mt-0.5">{value}</div></button>

// ---------- notifications centre ----------
export function AlertsTab({ person, lease, go }: { person: Person; lease?: Lease; go: (t: Tab) => void }) {
  const s = useStore(); const { read, mark } = useReadState(person.id); const [prefs, setPrefs] = usePrefs(person.id)
  const [seg, setSeg] = useState<'alerts' | 'messages' | 'settings'>('alerts')
  const alerts = tenantAlerts(s, person, lease).filter(a => visible(a, prefs))
  const msgs = s.messages.filter(m => m.to === person.phone || (person.email && m.to === person.email)).slice(0, 30)
  return <div className="space-y-3">
    <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Notifications</h2>{seg === 'alerts' && alerts.some(a => !read.has(a.id)) && <button className="text-xs text-brand-700 underline" onClick={() => mark(alerts.map(a => a.id))}>Mark all read</button>}</div>
    <div className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 text-[13px]" role="tablist">
      {([['alerts', 'Alerts'], ['messages', 'SMS and email'], ['settings', 'Settings']] as const).map(([id, l]) => <button key={id} role="tab" aria-selected={seg === id} onClick={() => setSeg(id)} className={cx('rounded-lg py-1.5', seg === id ? 'bg-white shadow-sm font-semibold' : 'text-slate-600')}>{l}</button>)}
    </div>
    {seg === 'alerts' && (alerts.length ? <div className="space-y-2">{alerts.map(a => <AlertCard key={a.id} a={a} unread={!read.has(a.id)} onOpen={() => { mark([a.id]); if (a.go) go(a.go) }} />)}</div> : <p className="text-sm text-slate-500">No alerts. You are all set.</p>)}
    {seg === 'messages' && <ul className="space-y-2">{msgs.map(m => <li key={m.id} className="rounded-xl bg-slate-50 p-3 text-sm"><div className="text-xs text-slate-500">{m.channel} · {fmtDateTime(m.sentAt)}</div>{m.body}</li>)}{!msgs.length && <li className="text-sm text-slate-500">No messages yet.</li>}</ul>}
    {seg === 'settings' && <div className="space-y-3 text-sm">
      <div className="rounded-xl ring-1 ring-slate-200 divide-y divide-slate-100">
        <div className="px-3 py-2 text-xs font-semibold text-slate-500 flex items-center gap-1"><BellRing size={13} />Send alerts by</div>
        {([['push', 'Push notification on this phone'], ['sms', 'SMS'], ['email', 'Email']] as const).map(([k, l]) => <Toggle key={k} label={l} on={prefs[k]} set={v => setPrefs({ [k]: v })} />)}
      </div>
      <div className="rounded-xl ring-1 ring-slate-200 divide-y divide-slate-100">
        <div className="px-3 py-2 text-xs font-semibold text-slate-500">Alert me about</div>
        {([['rent', 'Rent due, overdue and payments'], ['repairs', 'Repair updates'], ['news', 'Estate announcements']] as const).map(([k, l]) => <Toggle key={k} label={l} on={prefs[k]} set={v => setPrefs({ [k]: v })} />)}
      </div>
      <label className="flex items-center justify-between rounded-xl ring-1 ring-slate-200 px-3 py-2.5">Language<select aria-label="Language" className="rounded-lg border border-slate-300 px-2 py-1" value={prefs.lang} onChange={e => setPrefs({ lang: e.target.value as 'en' | 'ny' })}><option value="en">English</option><option value="ny">Chichewa</option></select></label>
      <p className="text-xs text-slate-500">Statutory notices (bills, receipts, final demands) are always sent by SMS. In production these settings are saved on the tenant's record and push alerts go through Firebase Cloud Messaging.</p>
    </div>}
  </div>
}
const Toggle = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) =>
  <label className="flex items-center justify-between px-3 py-2.5 cursor-pointer">{label}<input type="checkbox" role="switch" className="sr-only peer" checked={on} onChange={e => set(e.target.checked)} /><span className="w-9 h-5 rounded-full bg-slate-300 peer-checked:bg-brand-600 relative after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" /></label>

// ---------- vacant houses (advertising) ----------
const PALETTE = ['#2449b4', '#0f766e', '#b45309', '#7c3aed', '#be123c', '#15803d', '#0369a1']
export function HouseArt({ unit, className }: { unit: Unit; className?: string }) {
  const n = [...unit.id].reduce((a, c) => a + c.charCodeAt(0), 0); const c = PALETTE[n % PALETTE.length]
  const flat = unit.kind === 'Flat' || unit.kind === 'Office'; const shop = unit.kind === 'Shop'
  return <svg viewBox="0 0 160 100" className={className} role="img" aria-label={`${unit.kind} illustration`} preserveAspectRatio="xMidYMid slice">
    <rect width="160" height="100" fill={c} opacity="0.12" /><circle cx={130 - (n % 30)} cy="22" r="10" fill="#fbbf24" opacity="0.9" />
    <rect y="82" width="160" height="18" fill="#65a30d" opacity="0.35" />
    {flat ? <g><rect x="45" y="22" width="70" height="62" fill={c} /><g fill="#fff" opacity="0.85">{[0, 1, 2].map(r => [0, 1, 2].map(k => <rect key={`${r}${k}`} x={53 + k * 20} y={30 + r * 16} width="12" height="9" />))}</g><rect x="74" y="72" width="12" height="12" fill="#fff" opacity="0.9" /></g>
      : shop ? <g><rect x="40" y="38" width="80" height="46" fill={c} /><path d="M36 38h88l-6-12H42z" fill={c} opacity="0.7" /><rect x="48" y="50" width="40" height="20" fill="#fff" opacity="0.85" /><rect x="96" y="56" width="14" height="28" fill="#fff" opacity="0.9" /></g>
      : <g><rect x="45" y="46" width="70" height="38" fill={c} /><path d="M38 48 80 20l42 28z" fill={c} opacity="0.75" /><rect x="72" y="62" width="14" height="22" fill="#fff" opacity="0.9" /><rect x="53" y="56" width="12" height="10" fill="#fff" opacity="0.85" /><rect x="94" y="56" width="12" height="10" fill="#fff" opacity="0.85" /></g>}
  </svg>
}
const COND: Record<Unit['condition'], string> = { A: 'Excellent', B: 'Good', C: 'Fair', D: 'Needs work' }

export interface ApplyPreset { estateId: string; kind: Unit['kind']; bedrooms: number; label: string }
export function HousesTab({ onApply, signedIn }: { onApply?: (p: ApplyPreset) => void; signedIn?: boolean }) {
  const s = useStore()
  const [mode, setMode] = useState<'rent' | 'buy'>('rent'); const [city, setCity] = useState(''); const [beds, setBeds] = useState(0); const [maxRent, setMaxRent] = useState(0); const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const sales = s.sales.filter(x => x.status === 'Listed')
  const pool = mode === 'rent' ? s.units.filter(u => u.status === 'Vacant' && u.kind !== 'Plot') : s.units.filter(u => sales.some(x => x.unitId === u.id))
  const est = (u: Unit) => s.estates.find(e => e.id === u.estateId)!
  const price = (u: Unit) => mode === 'rent' ? u.monthlyRent : sales.find(x => x.unitId === u.id)?.listPrice || u.valuation
  const list = pool.filter(u => (!city || est(u).city === city) && (!beds || u.bedrooms >= beds) && (!maxRent || mode !== 'rent' || u.monthlyRent <= maxRent) && (!q || `${est(u).name} ${est(u).city} ${u.mhcNo} ${u.kind}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => price(a) - price(b))
  const cities = [...new Set(s.estates.map(e => e.city))]
  const u = open ? s.units.find(x => x.id === open) : undefined
  if (u) { const e = est(u); const sale = sales.find(x => x.unitId === u.id); return <div className="space-y-3">
    <button className="flex items-center gap-1 text-sm text-brand-700" onClick={() => setOpen(null)}><ChevronLeft size={16} />All houses</button>
    <HouseArt unit={u} className="w-full h-40 rounded-2xl" />
    <div><div className="text-xs text-slate-500">{u.mhcNo}</div><h2 className="text-lg font-bold leading-tight">{u.bedrooms ? `${u.bedrooms}-bedroom ` : ''}{u.kind.toLowerCase()} in {e.name}</h2><div className="text-sm text-slate-600 flex items-center gap-1"><MapPin size={13} />{e.city}, {e.region} Region · {u.plusCode}</div></div>
    <div className="text-2xl font-bold num text-brand-700">{mwk(price(u))}{mode === 'rent' && <span className="text-sm font-normal text-slate-500"> / month</span>}</div>
    <dl className="grid grid-cols-2 gap-2 text-sm">{([['Bedrooms', u.bedrooms || '—'], ['Floor area', `${u.sizeSqm} m²`], ['Condition', COND[u.condition]], [mode === 'rent' ? 'Deposit' : 'Deposit', mode === 'rent' ? mwk(u.monthlyRent * 2) : `${sale?.depositPct ?? 20}%`], ['Block', u.block || '—'], ['Office', e.office]] as [string, string | number][]).map(([k, v]) => <div key={k} className="rounded-xl bg-slate-50 p-2.5"><dt className="text-[11px] text-slate-500">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
    <a className="block text-sm text-brand-700 underline" href={`https://plus.codes/${u.plusCode}`} target="_blank" rel="noreferrer">Open location on a map</a>
    {mode === 'rent' ? (signedIn ? <p className="rounded-xl bg-sky-50 text-sky-900 p-3 text-sm">You already rent from MHC. To move to this house, ask for a transfer at the {e.office} office.</p>
      : <button className="w-full rounded-xl bg-brand-600 text-white py-3 font-semibold" onClick={() => onApply?.({ estateId: e.id, kind: u.kind, bedrooms: u.bedrooms, label: `${E.unitLabel(s, u.id)}` })}>Apply for this house</button>)
      : <p className="rounded-xl bg-sky-50 text-sky-900 p-3 text-sm">To buy, visit the {e.office} office or call MHC sales. Sitting tenants get first refusal; instalment plans over {sale?.months ?? 24} months are available.</p>}
    {mode === 'rent' && <p className="text-xs text-slate-500">Houses are allocated from the waiting list in score order. Applying puts you on the list for {e.name}; MHC offers a matching house when you reach the top.</p>}
  </div> }
  return <div className="space-y-3">
    <div><h2 className="text-lg font-bold">Houses available</h2><p className="text-xs text-slate-500">Live from MHC's property register. {pool.length} {mode === 'rent' ? 'to rent' : 'for sale'} now.</p></div>
    <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-[13px]">{(['rent', 'buy'] as const).map(m => <button key={m} onClick={() => { setMode(m); setOpen(null) }} className={cx('rounded-lg py-1.5', mode === m ? 'bg-white shadow-sm font-semibold' : 'text-slate-600')}>{m === 'rent' ? 'To rent' : 'For sale'}</button>)}</div>
    <label className="flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2"><Search size={15} className="text-slate-400" /><input className="flex-1 outline-none text-sm" placeholder="Estate, town or house number" value={q} onChange={e => setQ(e.target.value)} aria-label="Search houses" /></label>
    <div className="grid grid-cols-3 gap-1.5 text-[12px]">
      <select aria-label="Town" className="rounded-lg border border-slate-300 px-1.5 py-1.5" value={city} onChange={e => setCity(e.target.value)}><option value="">All towns</option>{cities.map(c => <option key={c}>{c}</option>)}</select>
      <select aria-label="Bedrooms" className="rounded-lg border border-slate-300 px-1.5 py-1.5" value={beds} onChange={e => setBeds(Number(e.target.value))}><option value={0}>Any beds</option>{[1, 2, 3, 4].map(b => <option key={b} value={b}>{b}+ beds</option>)}</select>
      <select aria-label="Maximum rent" disabled={mode !== 'rent'} className="rounded-lg border border-slate-300 px-1.5 py-1.5 disabled:opacity-50" value={maxRent} onChange={e => setMaxRent(Number(e.target.value))}><option value={0}>Any rent</option>{[100000, 200000, 300000, 500000].map(r => <option key={r} value={r}>≤ {r / 1000}k</option>)}</select>
    </div>
    <ul className="space-y-2.5">{list.map(x => { const e = est(x); return <li key={x.id}><button onClick={() => setOpen(x.id)} className="w-full text-left rounded-2xl ring-1 ring-slate-200 overflow-hidden flex">
      <HouseArt unit={x} className="w-28 shrink-0" />
      <div className="p-2.5 min-w-0 flex-1"><div className="font-semibold text-[14px] truncate">{e.name}, {e.city}</div><div className="text-[12px] text-slate-500 flex gap-2.5 mt-0.5"><span className="flex items-center gap-0.5"><BedDouble size={12} />{x.bedrooms || '—'}</span><span className="flex items-center gap-0.5"><Ruler size={12} />{x.sizeSqm} m²</span><span>{x.kind}</span></div><div className="font-bold num text-brand-700 mt-1">{mwk(price(x))}{mode === 'rent' && <span className="text-[11px] font-normal text-slate-500"> /month</span>}</div></div>
    </button></li> })}{!list.length && <li className="text-sm text-slate-500">No houses match. Try a wider search.</li>}</ul>
  </div>
}

