import { useEffect, useMemo, useState } from 'react'
import { LayoutDashboard, Building2, ClipboardList, Users, Receipt, Wallet, BookOpen, BarChart3, Wrench, Tag, FileText, Smartphone, Phone, MessageSquare, Plug, Settings as Cog, ShieldCheck, Search, RotateCcw, Menu, X } from 'lucide-react'
import { useStore, useUi, open, resetDemo, storageAvailable, act } from './store/store'
import { currentUser, balance } from './store/engine'
import { cx } from './components/ui'
import { DrawerHost } from './components/Drawers'
import Dashboard from './pages/Dashboard'
import Estates from './pages/Estates'
import Applications from './pages/Applications'
import Tenancies from './pages/Tenancies'
import Billing from './pages/Billing'
import Payments from './pages/Payments'
import Ledger from './pages/Ledger'
import Reports from './pages/Reports'
import MaintenancePage from './pages/Maintenance'
import Sales from './pages/Sales'
import Documents from './pages/Documents'
import Ussd from './pages/Ussd'
import TenantApp from './pages/TenantApp'
import Messages from './pages/Messages'
import Integrations from './pages/Integrations'
import Settings from './pages/Settings'
import Audit from './pages/Audit'

const NAV = [
  { group: 'Overview', items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, el: Dashboard }] },
  { group: 'Property and people', items: [
    { id: 'estates', label: 'Estates and units', icon: Building2, el: Estates },
    { id: 'applications', label: 'Applications', icon: ClipboardList, el: Applications },
    { id: 'tenancies', label: 'Tenancies', icon: Users, el: Tenancies },
  ] },
  { group: 'Money', items: [
    { id: 'billing', label: 'Billing and reminders', icon: Receipt, el: Billing },
    { id: 'payments', label: 'Payments', icon: Wallet, el: Payments },
    { id: 'ledger', label: 'Accounting ledger', icon: BookOpen, el: Ledger },
    { id: 'reports', label: 'Reports', icon: BarChart3, el: Reports },
  ] },
  { group: 'Operations', items: [
    { id: 'maintenance', label: 'Maintenance', icon: Wrench, el: MaintenancePage },
    { id: 'sales', label: 'Sales', icon: Tag, el: Sales },
    { id: 'documents', label: 'Documents', icon: FileText, el: Documents },
  ] },
  { group: 'Tenant channels', items: [
    { id: 'ussd', label: 'USSD simulator', icon: Phone, el: Ussd },
    { id: 'tenant-app', label: 'Tenant app', icon: Smartphone, el: TenantApp },
    { id: 'messages', label: 'SMS and email log', icon: MessageSquare, el: Messages },
  ] },
  { group: 'Administration', items: [
    { id: 'integrations', label: 'Integrations', icon: Plug, el: Integrations },
    { id: 'settings', label: 'Settings', icon: Cog, el: Settings },
    { id: 'audit', label: 'Audit trail', icon: ShieldCheck, el: Audit },
  ] },
]
const ALL = NAV.flatMap(g => g.items)
const route = () => { const h = location.hash.replace('#', '').split('/')[0]; return ALL.some(i => i.id === h) ? h : 'dashboard' }

export default function App() {
  const s = useStore(); const ui = useUi()
  const [page, setPage] = useState(route())
  const [menu, setMenu] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  useEffect(() => { const f = () => { setPage(route()); setMenu(false); window.scrollTo(0, 0) }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const Page = ALL.find(i => i.id === page)!.el
  const user = currentUser(s)

  return (
    <div className="min-h-full lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className={cx('bg-[#0f1b2d] text-slate-200 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:block z-30', menu ? 'fixed inset-0 overflow-y-auto' : 'hidden')}>
        <div className="flex items-center gap-2.5 px-4 py-4 border-b border-white/10">
          <Logo />
          <div className="min-w-0"><div className="font-bold text-white leading-tight">MHC-MIS</div><div className="text-[12px] text-slate-400 leading-tight">Malawi Housing Corporation</div></div>
          <button className="ml-auto lg:hidden p-2" aria-label="Close menu" onClick={() => setMenu(false)}><X size={18} /></button>
        </div>
        <nav className="px-2 py-3 space-y-4">
          {NAV.map(g => (
            <div key={g.group}>
              <div className="px-2 pb-1 text-[12px] text-slate-400">{g.group}</div>
              {g.items.map(i => (
                <a key={i.id} href={'#' + i.id} className={cx('flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px]', page === i.id ? 'bg-white/10 text-white font-medium' : 'hover:bg-white/5')}>
                  <i.icon size={17} className={page === i.id ? 'text-[#ff6b6b]' : 'text-slate-400'} />{i.label}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="px-4 py-4 text-[12px] text-slate-400 border-t border-white/10">Prototype with sample data. Every external system is simulated.</div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="flex items-center gap-2 px-3 sm:px-5 py-2.5">
            <button className="lg:hidden p-2 rounded-lg hover:bg-slate-100" aria-label="Open menu" onClick={() => setMenu(true)}><Menu size={20} /></button>
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-2">
              <label className="hidden sm:flex items-center gap-2 text-[13px] text-slate-600">
                <span className="hidden md:inline">Signed in as</span>
                <select aria-label="Switch user and role" value={s.currentUserId} onChange={e => switchUser(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 text-[13px] bg-white max-w-[15rem]">
                  {s.users.filter(u => u.id !== 'u0').map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                </select>
              </label>
              <button title="Reset demo data" onClick={() => setConfirmReset(true)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600" aria-label="Reset demo data"><RotateCcw size={18} /></button>
            </div>
          </div>
          <div className="sm:hidden px-3 pb-2">
            <select aria-label="Switch user and role" value={s.currentUserId} onChange={e => switchUser(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-[13px] bg-white">
              {s.users.filter(u => u.id !== 'u0').map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
            </select>
          </div>
        </header>
        {!storageAvailable() && <div className="bg-amber-50 text-amber-900 text-[13px] px-5 py-2">This browser is not saving changes, so they last until you reload.</div>}
        <main className="px-3 sm:px-6 py-6 max-w-[1400px]"><Page key={page} /></main>
        <footer className="px-6 pb-8 text-[12px] text-slate-500">MHC-MIS prototype v0.1 · {user.name}, {user.role}, {user.office}</footer>
      </div>

      <DrawerHost />
      <div className="fixed bottom-4 right-4 z-[60] space-y-2 max-w-sm" aria-live="polite">
        {ui.toasts.map(t => <div key={t.id} className={cx('rounded-lg px-4 py-3 text-sm shadow-lg', t.kind === 'ok' ? 'bg-[#0f1b2d] text-white' : 'bg-flag text-white')}>{t.text}</div>)}
      </div>
      {confirmReset && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div className="bg-white rounded-xl p-5 max-w-sm shadow-xl">
            <h2 className="font-semibold">Reset demo data?</h2>
            <p className="text-sm text-slate-600 mt-2">This replaces everything you have changed with the original sample data.</p>
            <div className="flex justify-end gap-2 mt-4">
              <button className="px-3 py-2 rounded-lg ring-1 ring-slate-300 text-sm" onClick={() => setConfirmReset(false)}>Cancel</button>
              <button className="px-3 py-2 rounded-lg bg-flag text-white text-sm" onClick={() => { resetDemo(); setConfirmReset(false) }}>Reset</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const switchUser = (id: string) => act(st => { st.currentUserId = id; const u = st.users.find(x => x.id === id)!; return u.name + ' (' + u.role + ')' }, r => 'Now working as ' + r)
function Logo() {
  return <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><rect width="34" height="34" rx="8" fill="#ce1126" /><path d="M7 17 17 8l10 9v9H7z" fill="#fff" /><rect x="14" y="19" width="6" height="7" fill="#0f1b2d" /><path d="M5 17.5 17 7l12 10.5" stroke="#000" strokeWidth="2" fill="none" /></svg>
}

function GlobalSearch() {
  const s = useStore()
  const [q, setQ] = useState('')
  const results = useMemo(() => {
    const t = q.trim().toLowerCase(); if (t.length < 2) return []
    const out: { label: string; sub: string; go: () => void }[] = []
    for (const l of s.leases) { const p = s.persons.find(x => x.id === l.personId)!; const u = s.units.find(x => x.id === l.unitId)!
      if (l.accNo.includes(t) || p.name.toLowerCase().includes(t) || u.mhcNo.toLowerCase().includes(t) || p.phone.includes(t) || p.nationalId.toLowerCase().includes(t)) out.push({ label: `${p.name} · ${l.accNo}`, sub: `${u.mhcNo} · ${l.status} · balance MWK ${balance(s, l.accNo).toLocaleString('en-GB')}`, go: () => open({ type: 'account', id: l.accNo }) }) }
    for (const u of s.units) if (u.mhcNo.toLowerCase().includes(t) || u.plusCode.toLowerCase().includes(t)) out.push({ label: u.mhcNo, sub: `${u.kind} · ${u.status} · ${u.plusCode}`, go: () => open({ type: 'unit', id: u.id }) })
    for (const sl of s.sales) if (sl.ref.toLowerCase().includes(t) || sl.accNo.includes(t)) out.push({ label: sl.ref, sub: `${sl.kind} · ${sl.status}`, go: () => open({ type: 'sale', id: sl.id }) })
    for (const m of s.maintenance) if (m.ref.toLowerCase().includes(t)) out.push({ label: m.ref, sub: `${m.category} · ${m.status}`, go: () => open({ type: 'maint', id: m.id }) })
    for (const p of s.persons) if (!s.leases.some(l => l.personId === p.id) && (p.name.toLowerCase().includes(t) || p.nationalId.toLowerCase().includes(t))) out.push({ label: p.name, sub: `Person · ID ${p.nationalId} · ${p.nrisStatus}`, go: () => open({ type: 'person', id: p.id }) })
    return out.slice(0, 10)
  }, [q, s])
  return (
    <div className="relative w-full max-w-md">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search account, name, MHC number, Plus Code, phone" aria-label="Search" className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-[14px] focus:bg-white outline-none focus:border-brand-500" />
      {results.length > 0 && (
        <div className="absolute left-0 right-0 mt-1 bg-white rounded-lg shadow-xl border border-slate-200 max-h-96 overflow-y-auto z-30">
          {results.map((r, i) => <button key={i} onClick={() => { r.go(); setQ('') }} className="block w-full text-left px-3 py-2 hover:bg-slate-50 border-b border-slate-100 last:border-0"><div className="text-sm font-medium">{r.label}</div><div className="text-[12px] text-slate-500">{r.sub}</div></button>)}
        </div>
      )}
    </div>
  )
}
