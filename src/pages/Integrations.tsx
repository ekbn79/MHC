import { useState } from 'react'
import { useStore, act } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Table, Td, Badge, Select, Btn, Note, Input } from '../components/ui'
import { fmtDateTime } from '../lib/format'
import { INTEGRATION_NAMES } from '../data/defaults'

const SYS_MATCH: Record<string, string> = { nris: 'NRB', airtel: 'Airtel', mpamba: 'Mpamba', bank: 'Bank', sms: 'SMS', ussd: 'USSD', email: 'Email', accounting: 'Accounting', lmis: 'LMIS' }
export default function Integrations() {
  const s = useStore(); const [sys, setSys] = useState('all')
  const log = s.integrationLog.filter(l => sys === 'all' || l.system.includes(SYS_MATCH[sys])).slice(0, 200)
  return (
    <>
      <PageHeader title="Integrations" sub="Each external system sits behind an adapter. In this prototype every adapter is a mock that answers like the real service, so the system runs on its own. The configuration guide explains how to switch each one to Live." />
      <div className="mb-4"><Note>Credentials are never stored in the database: each adapter points to a secret in the vault (shown as vault:…). Live mode is disabled in the prototype.</Note></div>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3 mb-4">
        {Object.entries(s.config.integrations).map(([k, c]) => (
          <Card key={k} title={INTEGRATION_NAMES[k]} actions={<Badge tone={c.enabled ? 'green' : 'gray'}>{c.enabled ? c.mode : 'Off'}</Badge>}>
            <div className="text-xs text-slate-500 break-all">Endpoint: {c.endpoint}</div>
            <div className="text-xs text-slate-500">Secret: {c.credentialRef}</div>
            <div className="flex gap-2 mt-3">
              <Btn size="sm" kind="secondary" onClick={() => act(st => E.logInt(st, INTEGRATION_NAMES[k], 'Out', 'Connection test: mock adapter responded', 'OK', 90 + Math.floor(Math.random() * 300)), 'Connection test passed (mock).')}>Test connection</Btn>
              <Btn size="sm" kind="ghost" onClick={() => setSys(k)}>View log</Btn>
            </div>
          </Card>
        ))}
      </div>
      <Card title="Integration log" actions={<Select value={sys} onChange={e => setSys(e.target.value)} className="!min-h-8 !py-1 w-56 text-[13px]"><option value="all">All systems</option>{Object.keys(s.config.integrations).map(k => <option key={k} value={k}>{INTEGRATION_NAMES[k]}</option>)}</Select>}>
        <Table head={['When', 'System', 'Direction', 'Event', 'Latency', 'Status']}>
          {log.map(l => <tr key={l.id}><Td className="whitespace-nowrap">{fmtDateTime(l.at)}</Td><Td>{l.system}</Td><Td>{l.direction === 'In' ? 'Inbound' : 'Outbound'}</Td><Td>{l.summary}</Td><Td right>{l.latencyMs} ms</Td><Td><Badge>{l.status}</Badge></Td></tr>)}
        </Table>
      </Card>
    </>
  )
}
