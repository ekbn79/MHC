import { useMemo, useState } from 'react'
import { useStore, open } from '../store/store'
import { Card, PageHeader, Table, Td, Select, Input, Link, Badge } from '../components/ui'
import { DocViewer } from '../components/Drawers'
import { fmtDateTime } from '../lib/format'
import type { DocRecord } from '../lib/types'

export default function Documents() {
  const s = useStore(); const [q, setQ] = useState(''); const [cat, setCat] = useState('all'); const [own, setOwn] = useState('all'); const [view, setView] = useState<DocRecord | null>(null)
  const cats = [...new Set(s.docs.map(d => d.category))].sort()
  const rows = useMemo(() => { const t = q.toLowerCase().split(/\s+/).filter(Boolean); return s.docs.filter(d => (cat === 'all' || d.category === cat) && (own === 'all' || d.ownerType === own) && t.every(w => (d.name + ' ' + d.text).toLowerCase().includes(w))).slice(0, 300) }, [s, q, cat, own])
  const ownerLink = (d: DocRecord) => {
    if (d.ownerType === 'lease') { const l = s.leases.find(x => x.id === d.ownerId); return l && <Link onClick={() => open({ type: 'account', id: l.accNo })}>Account {l.accNo}</Link> }
    if (d.ownerType === 'unit') { const u = s.units.find(x => x.id === d.ownerId); return u && <Link onClick={() => open({ type: 'unit', id: u.id })}>Unit {u.mhcNo}</Link> }
    if (d.ownerType === 'person') { const p = s.persons.find(x => x.id === d.ownerId); return p && <Link onClick={() => open({ type: 'person', id: p.id })}>{p.name}</Link> }
    if (d.ownerType === 'maintenance') { const m = s.maintenance.find(x => x.id === d.ownerId); return m && <Link onClick={() => open({ type: 'maint', id: m.id })}>Repair {m.ref}</Link> }
    if (d.ownerType === 'sale') { const x = s.sales.find(y => y.id === d.ownerId); return x && <Link onClick={() => open({ type: 'sale', id: x.id })}>Sale {x.ref}</Link> }
    if (d.ownerType === 'application') { const a = s.applications.find(y => y.id === d.ownerId); return a && <span>Application {a.ref}</span> }
    if (d.ownerType === 'estate') return <span>Estate {s.estates.find(e => e.id === d.ownerId)?.name}</span>
  }
  return (
    <>
      <PageHeader title="Document store" sub="Documents live with their record: every account, unit, person, repair and sale has its own documents panel. This screen searches all of them. Generated letters and receipts are filed automatically; uploads and photos are added from any record." />
      <Card title={`${rows.length} of ${s.docs.length} documents`} actions={<div className="flex flex-wrap gap-2"><Input placeholder="Full-text search" value={q} onChange={e => setQ(e.target.value)} className="!min-h-8 !py-1 w-52 text-[13px]" /><Select value={cat} onChange={e => setCat(e.target.value)} className="!min-h-8 !py-1 w-44 text-[13px]"><option value="all">All categories</option>{cats.map(c => <option key={c}>{c}</option>)}</Select><Select value={own} onChange={e => setOwn(e.target.value)} className="!min-h-8 !py-1 w-36 text-[13px]"><option value="all">Any record</option>{['lease', 'unit', 'person', 'application', 'maintenance', 'sale', 'estate'].map(c => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</Select></div>}>
        <Table head={['Document', 'Category', 'Filed on', 'Version', 'Filed', 'By', 'Retention']}>
          {rows.map(d => <tr key={d.id}><Td><Link onClick={() => setView(d)}>{d.name}</Link>{d.legalHold && <> <Badge tone="red">Legal hold</Badge></>}</Td><Td>{d.category}</Td><Td>{ownerLink(d)}</Td><Td right>v{d.version}</Td><Td className="whitespace-nowrap">{fmtDateTime(d.uploadedAt)}</Td><Td>{d.uploadedBy}</Td><Td className="text-xs">{d.retention}</Td></tr>)}
        </Table>
      </Card>
      {view && <DocViewer doc={view} onClose={() => setView(null)} />}
    </>
  )
}
