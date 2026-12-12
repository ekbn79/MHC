// Integration adapters. Every external system sits behind one interface.
// The prototype ships only Mock implementations; production swaps in Live ones
// (see the configuration guide) without touching the business logic in store/.

export interface NrisResult { status: 'Verified' | 'Failed' | 'Unavailable'; ref: string; reason: string; latencyMs: number }
export interface NrisAdapter { verify(input: { nationalId: string; name: string; dob: string }, opts: { outage: boolean }): NrisResult }

export interface SendResult { status: 'Delivered' | 'Queued' | 'Failed'; providerRef: string; latencyMs: number }
export interface SmsAdapter { send(to: string, body: string): SendResult }
export interface EmailAdapter { send(to: string, subject: string, body: string): SendResult }

export interface MobileMoneyCallback { txnId: string; msisdn: string; amount: number; accountRef: string; channel: 'Airtel Money' | 'TNM Mpamba'; at: string }
export interface MobileMoneyAdapter { name: 'Airtel Money' | 'TNM Mpamba'; pushPayment(msisdn: string, amount: number, accountRef: string): MobileMoneyCallback; feePct: number }

export interface AccountingAdapter { post(journalRef: string, system: string): { glRef: string; latencyMs: number } }
export interface LmisAdapter { lodgeTransfer(titleRef: string, plusCode: string): { lmisRef: string; latencyMs: number } }
export interface BankStatementRow { date: string; ref: string; amount: number; narrative: string }
export interface BankAdapter { parseStatement(text: string): BankStatementRow[] }

const lat = (a: number, b: number) => a + Math.floor(Math.random() * (b - a))
const rid = (p: string, n = 8) => p + Math.random().toString(36).slice(2, 2 + n).toUpperCase()

// --- Mock national registry (NRB / NRIS). Seeded people are added at start-up; these extra
// citizens exist so new applications can be tried in the demo. ---
export const mockRegistry = new Map<string, { name: string; dob: string }>([
  ['QW4R7T2P', { name: 'Thokozani Gondwe', dob: '1990-04-12' }],
  ['MZ8K3L5D', { name: 'Grace Nyirenda', dob: '1987-09-30' }],
  ['TB6H2J9C', { name: 'Yamikani Kumwenda', dob: '1995-01-22' }],
  ['RP3N8V4X', { name: 'Madalitso Chiume', dob: '1983-06-05' }],
  ['LK9F2W7S', { name: 'Tamanda Mbewe', dob: '1992-11-18' }],
])
export const ID_PATTERN = /^[A-Z0-9]{8}$/

export const nrisMock: NrisAdapter = {
  verify({ nationalId, name, dob }, { outage }) {
    const latencyMs = lat(300, 1200)
    if (outage) return { status: 'Unavailable', ref: '', reason: 'NRIS service unavailable (simulated outage). Record set to pending verification.', latencyMs }
    const id = nationalId.trim().toUpperCase()
    if (!ID_PATTERN.test(id)) return { status: 'Failed', ref: rid('NRB-'), reason: 'ID number format is invalid (8 letters or digits).', latencyMs }
    const rec = mockRegistry.get(id)
    if (!rec) return { status: 'Failed', ref: rid('NRB-'), reason: 'ID number not found in the national register.', latencyMs }
    const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
    if (norm(rec.name) !== norm(name)) return { status: 'Failed', ref: rid('NRB-'), reason: 'Name does not match the national register.', latencyMs }
    if (dob && rec.dob !== dob) return { status: 'Failed', ref: rid('NRB-'), reason: 'Date of birth does not match the national register.', latencyMs }
    return { status: 'Verified', ref: rid('NRB-'), reason: 'Name and date of birth match. Photo match passed.', latencyMs }
  },
}

export const smsMock: SmsAdapter = { send: () => ({ status: 'Delivered', providerRef: rid('SMS-'), latencyMs: lat(200, 900) }) }
export const emailMock: EmailAdapter = { send: () => ({ status: 'Delivered', providerRef: rid('MSG-'), latencyMs: lat(300, 1500) }) }

const mm = (name: 'Airtel Money' | 'TNM Mpamba', prefix: string): MobileMoneyAdapter => ({
  name, feePct: 1,
  pushPayment(msisdn, amount, accountRef) {
    const d = new Date(); const p = (n: number) => String(n).padStart(2, '0')
    const txnId = `${prefix}${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}.${p(d.getHours())}${p(d.getMinutes())}.${Math.floor(Math.random() * 1e5)}`
    return { txnId, msisdn, amount, accountRef, channel: name, at: '' }
  },
})
export const airtelMock = mm('Airtel Money', 'AM')
export const mpambaMock = mm('TNM Mpamba', 'MP')

export const accountingMock: AccountingAdapter = {
  post(_ref, system) {
    const prefix = { 'QuickBooks Online': 'QBO', 'Sage 300': 'SAGE', Odoo: 'ODOO', Pastel: 'PST', 'Microsoft Dynamics 365': 'D365' }[system] || 'GL'
    return { glRef: `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`, latencyMs: lat(150, 700) }
  },
}
export const lmisMock: LmisAdapter = { lodgeTransfer: () => ({ lmisRef: rid('LMIS-TT-', 6), latencyMs: lat(400, 1500) }) }

// Bank statement import: CSV with columns date,reference,amount,narrative
export const bankCsv: BankAdapter = {
  parseStatement(text) {
    return text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^date/i.test(l)).map(l => {
      const [date, ref, amount, ...rest] = l.split(',')
      return { date: (date || '').trim(), ref: (ref || '').trim(), amount: Number((amount || '0').replace(/[^0-9.]/g, '')), narrative: rest.join(',').trim() }
    }).filter(r => r.ref && r.amount > 0)
  },
}
