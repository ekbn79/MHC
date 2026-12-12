import { useMemo, useState } from 'react'
import { useStore } from '../store/store'
import { Card, PageHeader, Table, Td, Select, Input, CopyBtn } from '../components/ui'
import { fmtDateTime, csv } from '../lib/format'

export default function Audit() {
  const s = useStore(); const [q, setQ] = useState(''); const [user, setUser] = useState('all')
  const rows = useMemo(() => s.audit.filter(a => (user === 'all' || a.user === user) && (!q || `${a.action} ${a.entity} ${a.detail}`.toLowerCase().includes(q.toLowerCase()))).slice(0, 400), [s, q, user])
  return (
    <>
      <PageHeader title="Audit trail" sub="Every change and every document view, with who did it, in which role, and when. Entries cannot be edited or deleted." />
      <Card title={`${rows.length} entries`} actions={<div className="flex gap-2"><Input placeholder="Search" value={q} onChange={e => setQ(e.target.value)} className="!min-h-8 !py-1 w-44 text-[13px]" /><Select value={user} onChange={e => setUser(e.target.value)} className="!min-h-8 !py-1 w-48 text-[13px]"><option value="all">All users</option>{s.users.map(u => <option key={u.id}>{u.name}</option>)}</Select><CopyBtn label="Copy CSV" text={csv([['When', 'User', 'Role', 'Action', 'Record', 'Detail'], ...rows.map(a => [a.at, a.user, a.role, a.action, a.entity, a.detail])])} /></div>}>
        <Table head={['When', 'User', 'Role', 'Action', 'Record', 'Detail']}>
          {rows.map(a => <tr key={a.id}><Td className="whitespace-nowrap">{fmtDateTime(a.at)}</Td><Td>{a.user}</Td><Td className="text-xs">{a.role}</Td><Td>{a.action}</Td><Td className="text-xs">{a.entity}</Td><Td className="text-slate-600">{a.detail}</Td></tr>)}
        </Table>
      </Card>
    </>
  )
}
