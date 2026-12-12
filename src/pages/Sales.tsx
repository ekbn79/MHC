import { useState } from 'react'
import { useStore, open, act } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Badge, Link, Select, Input, Btn, Modal, Field, Note, Stat } from '../components/ui'
import { mwk, mwkShort, fmtDate } from '../lib/format'
import type { Sale } from '../lib/types'

export default function Sales() {
  const s = useStore(); const [add, setAdd] = useState(false)
  const pipe = s.sales.filter(x => x.status !== 'Title transferred')
  return (
    <>
      <PageHeader title="Sales: houses, plots and tenant-purchase" sub="Listings, buyer NRIS checks, price approval against a valuation, e-signed agreements, instalments on the same billing engine, and title transfer through the national LMIS." actions={<Btn onClick={() => setAdd(true)}>List a property</Btn>} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Stat label="Open sales" value={String(pipe.length)} />
        <Stat label="Pipeline value" value={mwkShort(pipe.reduce((a, x) => a + (x.agreedPrice || x.listPrice), 0))} />
        <Stat label="Instalments outstanding" value={mwkShort(s.sales.filter(x => x.accNo).reduce((a, x) => a + Math.max(0, x.agreedPrice - s.txns.filter(t => t.accNo === x.accNo).reduce((b, t) => b + t.credit, 0)), 0))} />
        <Stat label="Titles transferred" value={String(s.sales.filter(x => x.status === 'Title transferred').length)} />
      </div>
      <Card>
        <Table head={['Ref', 'Type', 'Property', 'Buyer', 'List price', 'Valuation', 'Agreed', 'Account', 'Status', 'Listed']}>
          {s.sales.map(x => { const u = s.units.find(y => y.id === x.unitId)!; const b = s.persons.find(p => p.id === x.buyerId); return <tr key={x.id} className="hover:bg-slate-50"><Td><Link onClick={() => open({ type: 'sale', id: x.id })}>{x.ref}</Link></Td><Td>{x.kind}</Td><Td>{u.mhcNo}<div className="text-xs text-slate-500">{s.estates.find(e => e.id === u.estateId)?.name}</div></Td><Td>{b?.name || '—'}</Td><Td right>{mwk(x.listPrice)}</Td><Td right>{mwk(x.valuation)}</Td><Td right>{x.agreedPrice ? mwk(x.agreedPrice) : ''}</Td><Td>{x.accNo}</Td><Td><Badge>{x.status}</Badge></Td><Td>{fmtDate(x.listedAt)}</Td></tr> })}
        </Table>
      </Card>
      {add && <ListModal onClose={() => setAdd(false)} />}
    </>
  )
}

function ListModal({ onClose }: { onClose: () => void }) {
  const s = useStore()
  const [kind, setKind] = useState<Sale['kind']>('Plot sale')
  const units = kind === 'Tenant-purchase' ? s.leases.filter(l => l.status === 'Active' && !s.sales.some(x => x.unitId === l.unitId)).map(l => s.units.find(u => u.id === l.unitId)!) : s.units.filter(u => u.status === 'Vacant' && (kind === 'Plot sale' ? u.kind === 'Plot' : u.kind !== 'Plot'))
  const [unit, setUnit] = useState(''); const u = s.units.find(x => x.id === (unit || units[0]?.id))
  const [price, setPrice] = useState(''); const [val, setVal] = useState('')
  return <Modal title="List a property for sale" onClose={onClose} footer={<><Btn kind="secondary" onClick={onClose}>Cancel</Btn><Btn disabled={!u} onClick={() => { const r = act(st => E.listForSale(st, u!.id, kind, Number(price || u!.valuation), Number(val || u!.valuation)), r => `${r.ref} listed. Valuation report filed.`); if (r) { onClose(); open({ type: 'sale', id: r.id }) } }}>List</Btn></>}>
    <div className="grid gap-3">
      <Field label="Sale type"><Select value={kind} onChange={e => { setKind(e.target.value as Sale['kind']); setUnit('') }}><option>Plot sale</option><option>House sale</option><option>Tenant-purchase</option></Select></Field>
      <Field label={kind === 'Tenant-purchase' ? 'Occupied unit (sitting tenant buys)' : 'Vacant property'}><Select value={unit || units[0]?.id || ''} onChange={e => setUnit(e.target.value)}>{units.map(x => <option key={x.id} value={x.id}>{x.mhcNo} · {x.kind} · valuation {mwk(x.valuation)}</option>)}</Select></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="List price (MWK)"><Input value={price} placeholder={u ? String(u.valuation) : ''} onChange={e => setPrice(e.target.value.replace(/[^0-9]/g, ''))} /></Field><Field label="Valuation (MWK)"><Input value={val} placeholder={u ? String(u.valuation) : ''} onChange={e => setVal(e.target.value.replace(/[^0-9]/g, ''))} /></Field></div>
      <Note>Needs the Sales officer role. Price approval later needs a Manager, and a price below valuation needs a written reason.</Note>
    </div>
  </Modal>
}
