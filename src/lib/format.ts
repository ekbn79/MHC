export const mwk = (n: number) => 'MWK ' + Math.round(n).toLocaleString('en-GB')
export const num = (n: number) => Math.round(n).toLocaleString('en-GB')
export const mwkShort = (n: number) => {
  const a = Math.abs(n)
  if (a >= 1e9) return 'MWK ' + (n / 1e9).toFixed(2) + ' bn'
  if (a >= 1e6) return 'MWK ' + (n / 1e6).toFixed(1) + ' m'
  if (a >= 1e3) return 'MWK ' + (n / 1e3).toFixed(0) + ' k'
  return mwk(n)
}
const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const isoDateTime = (d: Date) => `${isoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
export const now = () => isoDateTime(new Date())
export const today = () => isoDate(new Date())
export const parse = (s: string) => { const [d, t] = s.split('T'); const [y, m, dd] = d.split('-').map(Number); const [h, mi] = (t || '00:00').split(':').map(Number); return new Date(y, m - 1, dd, h, mi) }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const fmtDate = (s?: string) => { if (!s) return ''; const d = parse(s); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` }
export const fmtDateTime = (s?: string) => { if (!s) return ''; const d = parse(s); return `${fmtDate(s)} ${pad(d.getHours())}:${pad(d.getMinutes())}` }
export const period = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
export const periodLabel = (p: string) => { const [y, m] = p.split('-').map(Number); return `${MONTHS[m - 1]} ${y}` }
export const monthName = (p: string) => { const [, m] = p.split('-').map(Number); return ['January','February','March','April','May','June','July','August','September','October','November','December'][m - 1] }
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return isoDateTime(d) }
export const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1)
export const daysBetween = (a: string, b: string) => Math.floor((parse(b).getTime() - parse(a).getTime()) / 86400000)
export const fill = (tpl: string, vars: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`))
export const maskPhone = (p: string) => p.replace(/^(\d{4})\d{3}(\d{3})$/, '$1 xxx $2')
export const csv = (rows: (string | number)[][]) => rows.map(r => r.map(c => { const s = String(c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }).join(',')).join('\n')

// Deterministic PRNG so seeded data is the same on every load
export function rng(seed: number) {
  let s = seed >>> 0
  const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return { next, int: (a: number, b: number) => a + Math.floor(next() * (b - a + 1)), pick: <T,>(arr: T[]) => arr[Math.floor(next() * arr.length)], chance: (p: number) => next() < p }
}
