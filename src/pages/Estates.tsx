import { useMemo, useState } from 'react'
import { useStore, open, act } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Badge, Link, Select, Input, Btn, Modal, Field, Note, cx } from '../components/ui'
import { PlusCode, DocPanel } from '../components/Drawers'
import { mwk, mwkShort } from '../lib/format'
import { encodePlusCode } from '../lib/olc'
import type { Unit, UnitKind } from '../lib/types'

const COLORS: Record<string, string> = { Occupied: '#2449b4', Vacant: '#16a34a', 'Under repair': '#d97706', Reserved: '#7c3aed', 'For sale': '#db2777', Sold: '#64748b', Condemned: '#ce1126' }

export default function Estates() {
  const s = useStore()
  const [estate, setEstate] = useState('all'); const [kind, setKind] = useState('all'); const [status, setStatus] = useState('all'); const [q, setQ] = useState('')
  const [add, setAdd] = useState(false)
  const units = useMemo(() => s.units.filter(u => (estate === 'all' || u.estateId === estate) && (kind === 'all' || u.kind === kind) && (status === 'all' || u.status === status) && (!q || (u.mhcNo + u.plusCode).toLowerCase().includes(q.toLowerCase()))), [s, estate, kind, status, q])
  const tenantOf = (u: Unit) => { const l = s.leases.find(x => x.unitId === u.id && x.status !== 'Ended'); return l ? { l, p: s.persons.find(p => p.id === l.personId)! } : null }
  return (
    <>
      <PageHeader title="Estates and units" sub="Every house, flat, shop and plot has an MHC number and a Plus Code, the same location key as the national LMIS." actions={<Btn onClick={() => setAdd(true)}>Add unit or plot</Btn>} />
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 mb-4">
        {s.estates.map(e => {
          const us = s.units.filter(u => u.estateId === e.id); const occ = us.filter(u => u.status === 'Occupied').length
          return <button key={e.id} onClick={() => setEstate(estate === e.id ? 'all' : e.id)} className={cx('text-left bg-white rounded-xl border shadow-sm p-4', estate === e.id ? 'border-brand-500 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-300')}>
            <div className="flex justify-between gap-2"><div><div className="font-semibold">{e.name}</div><div className="text-[13px] text-slate-500">{e.city} · {e.region} region · {e.code}</div></div><div className="text-right"><div className="text-lg font-semibold num">{us.length}</div><div className="text-xs text-slate-500">units</div></div></div>
            <div className="flex h-2 rounded-full overflow-hidden mt-3 bg-slate-100">{Object.keys(COLORS).map(st => { const n = us.filter(u => u.status === st).length; return n ? <div key={st} title={`${st}: ${n}`} style={{ width: `${(n / us.length) * 100}%`, background: COLORS[st] }} /> : null })}</div>
            <div className="text-xs text-slate-500 mt-2 flex justify-between"><span>{occ} occupied · {us.filter(u => u.status === 'Vacant').length} vacant</span><span className="font-mono">{e.plusCode}</span></div>
          </button>
        })}
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-4">
        <Card title={`Units (${units.length})`} actions={<div className="flex flex-wrap gap-2">
          <Input placeholder="MHC no. or Plus Code" value={q} onChange={e => setQ(e.target.value)} className="!min-h-8 !py-1 w-44 text-[13px]" />
          <Select value={estate} onChange={e => setEstate(e.target.value)} className="!min-h-8 !py-1 w-36 text-[13px]"><option value="all">All estates</option>{s.estates.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</Select>
          <Select value={kind} onChange={e => setKind(e.target.value)} className="!min-h-8 !py-1 w-28 text-[13px]"><option value="all">All types</option>{['House', 'Flat', 'Shop', 'Plot'].map(k => <option key={k}>{k}</option>)}</Select>
          <Select value={status} onChange={e => setStatus(e.target.value)} className="!min-h-8 !py-1 w-32 text-[13px]"><option value="all">All statuses</option>{Object.keys(COLORS).map(k => <option key={k}>{k}</option>)}</Select>
        </div>}>
          <Table head={['MHC no.', 'Type', 'Estate', 'Plus Code', 'Rent', 'Status', 'Tenant / account']}>
            {units.slice(0, 200).map(u => { const t = tenantOf(u); const e = s.estates.find(x => x.id === u.estateId)!
              return <tr key={u.id} className="hover:bg-slate-50"><Td className="whitespace-nowrap"><Link onClick={() => open({ type: "unit", id: u.id })}>{u.mhcNo}</Link></Td><Td>{u.kind}{u.bedrooms ? ` ${u.bedrooms}-bed` : ''}</Td><Td>{e.name}</Td><Td><PlusCode code={u.plusCode} /></Td><Td right>{u.kind === 'Plot' ? `${mwkShort(u.groundRentYear)}/yr` : mwk(u.monthlyRent)}</Td><Td><Badge>{u.status}</Badge></Td><Td>{t ? <Link onClick={() => open({ type: 'account', id: t.l.accNo })}>{t.p.name} · {t.l.accNo}</Link> : '—'}</Td></tr> })}
          </Table>
        </Card>
        <div className="space-y-4">
          <Card title={estate === 'all' ? 'National view' : `Map: ${s.estates.find(e => e.id === estate)?.name}`}>
            <EstateMap estateId={estate} units={units} onPick={setEstate} />
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">{Object.entries(COLORS).map(([k, c]) => <span key={k} className="inline-flex items-center gap-1 text-xs text-slate-600"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{k}</span>)}</div>
            <p className="text-xs text-slate-500 mt-2">Positions plotted from each unit's Plus Code. Click a dot to open the unit. In production this is a base map (OpenStreetMap or the LMIS map service).</p>
          </Card>
          {estate !== 'all' && <DocPanel ownerType="estate" ownerId={estate} title="Estate documents" />}
        </div>
      </div>
      {add && <AddUnit onClose={() => setAdd(false)} />}
    </>
  )
}

const LAKE: [number, number][] = [[-9.5, 33.95], [-10.5, 34.05], [-11.6, 34.25], [-12.9, 34.3], [-13.7, 34.6], [-14.4, 35.2], [-14.0, 35.3], [-13.2, 34.85], [-12.2, 34.75], [-11.2, 34.6], [-10.3, 34.55], [-9.6, 34.1]]
function EstateMap({ estateId, units, onPick }: { estateId: string; units: Unit[]; onPick: (id: string) => void }) {
  const s = useStore()
  const W = 360, H = estateId === 'all' ? 520 : 320
  if (estateId === 'all') {
    // Malawi spans roughly 9.4°S to 17.1°S and 32.7°E to 35.9°E
    const x = (lng: number) => ((lng - 32.6) / 3.5) * W, y = (lat: number) => ((-lat - 9.3) / 8) * H
    return <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-sky-50 rounded-lg" role="img" aria-label="Estates across Malawi">
      <path d={LAKE.map(([la, lo], i) => `${i ? 'L' : 'M'}${x(lo).toFixed(1)},${y(la).toFixed(1)}`).join(' ') + ' Z'} fill="#bfdbfe" />
      <text x={x(34.62)} y={y(-12.6)} fontSize="11" fill="#1d4ed8" transform={`rotate(80 ${x(34.62)} ${y(-12.6)})`}>Lake Malawi</text>
      {[...new Set(s.estates.map(e => e.city))].map(city => { const es = s.estates.filter(e => e.city === city); const lat = es.reduce((a, e) => a + e.lat, 0) / es.length, lng = es.reduce((a, e) => a + e.lng, 0) / es.length; const n = s.units.filter(u => es.some(e => e.id === u.estateId)).length
        return <g key={city} onClick={() => onPick(es[0].id)} className="cursor-pointer"><title>{es.map(e => e.name).join(', ')}</title>
          <circle cx={x(lng)} cy={y(lat)} r={5 + n / 4} fill="#2449b4" fillOpacity="0.85" stroke="#fff" strokeWidth="2" />
          <text x={x(lng) - 12 - n / 4} y={y(lat) + 4} textAnchor="end" fontSize="12" fontWeight="600" fill="#0f1b2d">{city}</text>
          <text x={x(lng) - 12 - n / 4} y={y(lat) + 18} textAnchor="end" fontSize="11" fill="#475569">{es.length > 1 ? `${es.length} estates, ` : ''}{n} units</text></g> })}
    </svg>
  }
  const pts = units.filter(u => u.estateId === estateId)
  const lats = pts.map(u => u.lat), lngs = pts.map(u => u.lng)
  const [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
  const pad = 24, x = (lng: number) => pad + ((lng - c) / (d - c || 1)) * (W - 2 * pad), y = (lat: number) => pad + ((b - lat) / (b - a || 1)) * (H - 2 * pad)
  return <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-[#f2f5ef] rounded-lg" role="img" aria-label="Unit positions">
    {[0.25, 0.5, 0.75].map(f => <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="#e1e6dc" />)}
    {[0.25, 0.5, 0.75].map(f => <line key={'v' + f} y1={0} y2={H} x1={W * f} x2={W * f} stroke="#e1e6dc" />)}
    {pts.map(u => <g key={u.id} className="cursor-pointer" onClick={() => open({ type: 'unit', id: u.id })}><title>{`${u.mhcNo} · ${u.status} · ${u.plusCode}`}</title>{u.kind === 'Plot' ? <rect x={x(u.lng) - 6} y={y(u.lat) - 6} width="12" height="12" fill={COLORS[u.status]} stroke="#fff" strokeWidth="1.5" /> : <circle cx={x(u.lng)} cy={y(u.lat)} r="7" fill={COLORS[u.status]} stroke="#fff" strokeWidth="1.5" />}</g>)}
  </svg>
}

function AddUnit({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState({ estateId: s.estates[0].id, kind: 'House' as UnitKind, block: 'E', number: '30', bedrooms: '2', band: 'C', lat: String(s.estates[0].lat + 0.003), lng: String(s.estates[0].lng + 0.003), size: '90' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const lat = Number(f.lat), lng = Number(f.lng); const code = isFinite(lat) && isFinite(lng) ? encodePlusCode(lat, lng) : '—'
  const save = () => act(st => {
    E.require(st, 'allocate', 'add units')
    const e = st.estates.find(x => x.id === f.estateId)!; const band = st.config.rentBands.find(b => b.code === f.band)!
    const mhcNo = f.kind === 'Plot' ? `${e.code}-P${String(st.units.filter(u => u.estateId === e.id && u.kind === 'Plot').length + 1).padStart(3, '0')}` : `${e.code}-${f.block}${f.number}`
    if (st.units.some(u => u.mhcNo === mhcNo)) throw new E.RuleError(`${mhcNo} already exists.`)
    st.units.push({ id: 'u-new-' + E.next(st, 'unit', 1), mhcNo, estateId: e.id, block: f.kind === 'Plot' ? '' : f.block, number: f.kind === 'Plot' ? mhcNo.split('-')[1] : f.number, kind: f.kind, bedrooms: Number(f.bedrooms), sizeSqm: Number(f.size), condition: 'A', rentBand: f.band, monthlyRent: f.kind === 'Plot' ? 0 : band.monthly, groundRentYear: f.kind === 'Plot' ? band.monthly : 0, status: 'Vacant', lat, lng, plusCode: code, titleRef: `${e.city.slice(0, 2).toUpperCase()}/${e.code}/${2000 + st.units.length}`, valuation: band.monthly * 150 })
    E.audit(st, 'Unit added', mhcNo, `${f.kind} at ${code}`)
    return mhcNo
  }, r => `${r} added as Vacant.`) && onClose()
  return <Modal title="Add unit or plot" onClose={onClose} footer={<><Btn kind="secondary" onClick={onClose}>Cancel</Btn><Btn onClick={save}>Save</Btn></>}>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Estate" className="col-span-2"><Select value={f.estateId} onChange={set('estateId')}>{s.estates.map(e => <option key={e.id} value={e.id}>{e.name}, {e.city}</option>)}</Select></Field>
      <Field label="Type"><Select value={f.kind} onChange={set('kind')}>{['House', 'Flat', 'Shop', 'Office', 'Plot'].map(k => <option key={k}>{k}</option>)}</Select></Field>
      <Field label="Rent band"><Select value={f.band} onChange={set('band')}>{s.config.rentBands.map(b => <option key={b.code} value={b.code}>{b.code}: {b.label} ({mwk(b.monthly)})</option>)}</Select></Field>
      {f.kind !== 'Plot' && <><Field label="Block"><Input value={f.block} onChange={set('block')} /></Field><Field label="Number"><Input value={f.number} onChange={set('number')} /></Field><Field label="Bedrooms"><Input value={f.bedrooms} onChange={set('bedrooms')} /></Field></>}
      <Field label="Size (m²)"><Input value={f.size} onChange={set('size')} /></Field>
      <Field label="Latitude"><Input value={f.lat} onChange={set('lat')} /></Field><Field label="Longitude"><Input value={f.lng} onChange={set('lng')} /></Field>
      <div className="col-span-2"><Note>Plus Code computed from the coordinates: <b className="font-mono">{code}</b>. On a field tablet the coordinates come from GPS.</Note></div>
    </div>
  </Modal>
}
