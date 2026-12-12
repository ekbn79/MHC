// Sanity checks: seeded data ties out (sub-ledger = GL control accounts, every journal balances).
import { seed } from '../src/data/seed'
import * as E from '../src/store/engine'
const s = seed()
const gl = E.glBalances(s); const sub = E.subledgerTotals(s)
console.log({ estates: s.estates.length, units: s.units.length, persons: s.persons.length, leases: s.leases.length, active: s.leases.filter(l => l.status === 'Active').length, txns: s.txns.length, payments: s.payments.length, journals: s.journals.length, docs: s.docs.length, apps: s.applications.length, maint: s.maintenance.length, sales: s.sales.map(x => x.status), msgs: s.messages.length })
console.log('GL 1200', gl['1200'], 'sub tenancy', sub.ten, 'GL 1210', gl['1210'], 'sub sales', sub.sal)
const tb = Object.values(gl).reduce((a, b) => a + b, 0); console.log('TB sum (should be 0):', tb)
console.log('Banda bal', E.balance(s, '10234'), s.payments.filter(p => p.accNo === '10234').slice(0, 3).map(p => [p.receivedAt, p.amount, p.status, p.txnId]))
console.log('app statuses', s.applications.map(a => a.status).join(','))
console.log('ageing', E.ageing(s)); console.log('json KB', Math.round(JSON.stringify(s).length / 1024))
console.log('units status', s.units.reduce((a: any, u) => (a[u.status] = (a[u.status] || 0) + 1, a), {}))
console.log('plus code sample', s.estates[0].plusCode, s.units[0].plusCode)
