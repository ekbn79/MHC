import { useMemo, useState } from 'react'
import { useStore, open } from '../store/store'
import { Card, PageHeader, Table, Td, Badge, Select, Input, Link } from '../components/ui'
import { fmtDateTime } from '../lib/format'

export default function Messages() {
  const s = useStore(); const [ch, setCh] = useState('all'); const [q, setQ] = useState(''); const [lang, setLang] = useState('all')
  const rows = useMemo(() => s.messages.filter(m => (ch === 'all' || m.channel === ch) && (lang === 'all' || m.language === lang) && (!q || `${m.to} ${m.accNo} ${m.body} ${m.template}`.toLowerCase().includes(q.toLowerCase()))).slice(0, 300), [s, ch, q, lang])
  return (
    <>
      <PageHeader title="SMS and email log" sub="Every message the system sends, through the (simulated) SMS aggregator and mail server. Bills, reminders, receipts, offers and repair updates use the templates on the Settings screen, in English or Chichewa by the tenant's choice." />
      <Card title={`${rows.length} messages`} actions={<div className="flex flex-wrap gap-2"><Input placeholder="Phone, account, text" value={q} onChange={e => setQ(e.target.value)} className="!min-h-8 !py-1 w-48 text-[13px]" /><Select value={ch} onChange={e => setCh(e.target.value)} className="!min-h-8 !py-1 w-28 text-[13px]"><option value="all">All</option><option>SMS</option><option>Email</option><option>Push</option></Select><Select value={lang} onChange={e => setLang(e.target.value)} className="!min-h-8 !py-1 w-32 text-[13px]"><option value="all">Any language</option><option value="en">English</option><option value="ny">Chichewa</option></Select></div>}>
        <Table head={['Sent', 'Channel', 'To', 'Account', 'Template', 'Message', 'Status']}>
          {rows.map(m => <tr key={m.id}><Td className="whitespace-nowrap">{fmtDateTime(m.sentAt)}</Td><Td>{m.channel}</Td><Td className="text-xs">{m.to}</Td><Td>{m.accNo && <Link onClick={() => open({ type: 'account', id: m.accNo! })}>{m.accNo}</Link>}</Td><Td className="text-xs">{m.template}{m.language === 'ny' && ' (NY)'}</Td><Td className="max-w-xl">{m.subject && <div className="font-medium text-xs">{m.subject}</div>}{m.body}</Td><Td><Badge>{m.status}</Badge></Td></tr>)}
        </Table>
      </Card>
    </>
  )
}
