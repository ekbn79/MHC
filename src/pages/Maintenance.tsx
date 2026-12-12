import { useState } from 'react'
import { useStore, open, act } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Badge, Select, Btn, Modal, Field, Textarea, Stat, cx } from '../components/ui'
import { mwk, fmtDate, now } from '../lib/format'
import { REPAIR_CATEGORIES } from '../data/defaults'
import type { MaintStatus, Priority } from '../lib/types'

const COLS: MaintStatus[] = ['Reported', 'Inspected', 'Approved', 'In progress', 'Completed', 'Closed']
export default function MaintenancePage() {
  const s = useStore(); const [estate, setEstate] = useState('all'); const [add, setAdd] = useState(false)
  const items = s.maintenance.filter(m => estate === 'all' || s.units.find(u => u.id === m.unitId)?.estateId === estate)
  const open_ = items.filter(m => !['Closed', 'Completed'].includes(m.status)); const late = open_.filter(m => now() > m.slaDue)
  const closed = items.filter(m => m.rating); const avg = closed.length ? closed.reduce((a, m) => a + (m.rating || 0), 0) / closed.length : 0
  return (
    <>
      <PageHeader title="Maintenance and works orders" sub={`Requests from tenants (app, USSD, call centre) and from inspections. Service levels: emergency ${s.config.sla.Emergency} hours, urgent ${s.config.sla.Urgent / 24} days, routine ${s.config.sla.Routine / 24} days. Estimates over ${mwk(s.config.maintenanceApprovalLimit)} need a Manager.`} actions={<><Select value={estate} onChange={e => setEstate(e.target.value)} className="w-40"><option value="all">All estates</option>{s.estates.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</Select><Btn onClick={() => setAdd(true)}>New request</Btn></>} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Stat label="Open requests" value={String(open_.length)} />
        <Stat label="Past service level" value={String(late.length)} tone={late.length ? 'bad' : 'good'} />
        <Stat label="Spend recorded" value={mwk(items.reduce((a, m) => a + m.actualCost, 0))} />
        <Stat label="Tenant rating" value={avg ? avg.toFixed(1) + ' / 5' : '—'} sub={`${closed.length} rated jobs`} />
      </div>
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {COLS.map(c => { const col = items.filter(m => m.status === c); return (
          <div key={c} className="bg-slate-200/60 rounded-xl p-2 min-w-0">
            <div className="flex justify-between px-1 pb-2 text-sm font-semibold"><span>{c}</span><span className="text-slate-500">{col.length}</span></div>
            <div className="space-y-2">{col.map(m => { const lateM = !['Closed', 'Completed'].includes(m.status) && now() > m.slaDue; return (
              <button key={m.id} onClick={() => open({ type: 'maint', id: m.id })} className={cx('w-full text-left bg-white rounded-lg p-2.5 shadow-sm border hover:border-brand-500', lateM ? 'border-red-300' : 'border-transparent')}>
                <div className="flex justify-between gap-1"><span className="text-xs font-mono text-slate-500">{m.ref}</span><Badge>{m.priority}</Badge></div>
                <div className="text-sm font-medium mt-1">{m.category}</div>
                <div className="text-xs text-slate-500">{s.units.find(u => u.id === m.unitId)?.mhcNo} · {m.channel}</div>
                <div className={cx('text-xs mt-1', lateM ? 'text-flag font-medium' : 'text-slate-500')}>{lateM ? 'Late: ' : 'Due '}{fmtDate(m.slaDue)}</div>
              </button>) })}</div>
          </div>) })}
      </div>
      {add && <NewRequest onClose={() => setAdd(false)} />}
    </>
  )
}

function NewRequest({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [unit, setUnit] = useState(s.units.find(u => u.status === 'Occupied')!.id); const [cat, setCat] = useState(REPAIR_CATEGORIES[0]); const [pri, setPri] = useState<Priority>('Routine'); const [ch, setCh] = useState('Call centre'); const [desc, setDesc] = useState('')
  const lease = s.leases.find(l => l.unitId === unit && l.status !== 'Ended'); const tenant = s.persons.find(p => p.id === lease?.personId)
  return <Modal title="New repair request" onClose={onClose} footer={<><Btn kind="secondary" onClick={onClose}>Cancel</Btn><Btn onClick={() => { const r = act(st => E.createMaintenance(st, { unitId: unit, category: cat, description: desc, priority: pri, channel: ch as 'Office', reportedBy: tenant?.name || E.currentUser(st).name, accNo: lease?.accNo }), r => `${r.ref} logged. Tenant gets an SMS with the target date.`); if (r) { onClose(); open({ type: 'maint', id: r.id }) } }}>Log request</Btn></>}>
    <div className="grid gap-3">
      <Field label="Unit" hint={tenant ? `Tenant: ${tenant.name} (${lease?.accNo})` : 'Vacant unit'}><Select value={unit} onChange={e => setUnit(e.target.value)}>{s.units.filter(u => u.kind !== 'Plot').map(u => <option key={u.id} value={u.id}>{u.mhcNo} · {u.status}</option>)}</Select></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Category"><Select value={cat} onChange={e => setCat(e.target.value)}>{REPAIR_CATEGORIES.map(c => <option key={c}>{c}</option>)}</Select></Field><Field label="Priority"><Select value={pri} onChange={e => setPri(e.target.value as Priority)}><option>Emergency</option><option>Urgent</option><option>Routine</option></Select></Field></div>
      <Field label="Received via"><Select value={ch} onChange={e => setCh(e.target.value)}>{['Call centre', 'Office', 'Email', 'Inspection'].map(c => <option key={c}>{c}</option>)}</Select></Field>
      <Field label="Description"><Textarea rows={3} value={desc} onChange={e => setDesc(e.target.value)} /></Field>
    </div>
  </Modal>
}
