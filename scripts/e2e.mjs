// End-to-end smoke test: opens every screen, drives the main flows, fails on any console error.
// Usage: node scripts/e2e.mjs <path-to-index.html | http(s) URL> <screenshot-dir>
// Needs Playwright (npm i -D playwright). Set CHROME_PATH to use a specific Chrome/Chromium binary.
import { chromium } from 'playwright'
const arg = process.argv[2]
const url = /^https?:/.test(arg) ? arg.replace(/#.*$/, '') : 'file://' + arg
const shots = process.argv[3]
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
const errors = []
page.on('pageerror', e => errors.push('pageerror: ' + e.message))
page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push('console: ' + m.text()) })
const toast = async () => { await page.waitForTimeout(250); return (await page.locator('[aria-live=polite] > div').allTextContents()).join(' | ') }
const log = (...a) => console.log(...a)
await page.goto(url); await page.waitForSelector('text=Management dashboard')
const pages = ['dashboard', 'estates', 'applications', 'tenancies', 'billing', 'payments', 'ledger', 'reports', 'maintenance', 'sales', 'documents', 'ussd', 'tenant-app', 'messages', 'integrations', 'settings', 'audit']
for (const p of pages) { await page.goto(url + '#' + p); await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/${p}.png`, fullPage: false }); log('ok page', p) }

// 1. Counter application with NRIS check (as Estates officer)
await page.goto(url + '#applications')
await page.selectOption('select[aria-label="Switch user and role"] >> nth=0', { label: 'James Mwale (Estates officer)' })
await page.click('text=New application')
await page.locator('button:has-text("Thokozani Gondwe")').click()
await page.check('text=The applicant consents')
await page.click('text=Verify ID and submit'); log('apply:', await toast())
// mismatch
await page.click('role=tab[name=/New application/]')
await page.fill('input[maxlength="8"]', 'MZ8K3L5D'); await page.locator('label:has-text("Full name") input').fill('Grace Nyirendaa'); await page.locator('label:has-text("Mobile number") input').fill('0999000222')
await page.check('text=The applicant consents'); await page.click('text=Verify ID and submit'); log('mismatch:', await toast())

// 2. Offer out of order as estates officer -> blocked; as top-of-queue -> ok
await page.click('role=tab[name=/Waiting list/]')
await page.locator('button:has-text("Offer unit")').first().click()
await page.locator('[role=dialog] button:has-text("Send offer")').click(); log('offer:', await toast())
await page.keyboard.press('Escape')
await page.locator('button:has-text("Applicant accepts")').first().click(); log('accept:', await toast())
await page.waitForTimeout(300)
await page.locator('button:has-text("E-sign and activate lease")').click(); log('sign:', await toast())
await page.screenshot({ path: `${shots}/account-drawer.png` })
await page.keyboard.press('Escape')

// 3. Billing as billing officer, then receipt attempt (should be blocked)
await page.goto(url + '#billing')
await page.selectOption('select[aria-label="Switch user and role"] >> nth=0', { label: 'Esther Chirwa (Billing officer)' })
await page.locator('button:has-text("Raise bills for"), button:has-text("Bill any missed")').first().click(); log('billing:', await toast())
await page.locator('tr:has-text("Overdue notice") button:has-text("Run now")').click(); log('reminder:', await toast())
await page.locator('tr:has-text("Final notice") button:has-text("Run now")').click(); log('penalty:', await toast())

// 4. Mobile money callback + duplicate (as finance)
await page.goto(url + '#payments')
await page.selectOption('select[aria-label="Switch user and role"] >> nth=0', { label: 'Peter Nkhoma (Finance / cashier)' })
await page.click('role=tab[name="Simulate mobile money"]')
await page.click('text=Send payment callback'); log('callback:', await toast())
await page.click('text=Resend same transaction'); log('duplicate:', await toast())
await page.click('role=tab[name="Bank statement import"]'); await page.click('text=Import and match'); log('bank:', await page.locator('text=/matched and receipted/').textContent())
await page.click('role=tab[name=/Suspense queue/]')
await page.locator('input[placeholder="e.g. 10240"]').first().fill('10240'); await page.locator('button:has-text("Allocate")').first().click(); log('suspense:', await toast())
await page.click('role=tab[name="Settlement and reconciliation"]'); await page.locator('button:has-text("Import settlement report")').first().click(); log('settle:', await toast())
await page.screenshot({ path: `${shots}/settlement.png` })

// 5. USSD pay flow as Banda
await page.goto(url + '#ussd')
await page.click('text=Call'); await page.fill('input[aria-label="USSD reply"]', '1'); await page.click('button:has-text("Send")'); log('ussd bal:', (await page.locator('.whitespace-pre-wrap').textContent()).replace(/\n/g, ' / '))
await page.click('button:has-text("OK")'); await page.click('text=Call')
for (const v of ['2', '2', '50000', '2', '1234']) { await page.fill('input[aria-label="USSD reply"]', v); await page.click('button:has-text("Send")') }
log('ussd pay:', (await page.locator('.whitespace-pre-wrap').textContent()).replace(/\n/g, ' / '))
await page.click('button:has-text("OK")'); await page.click('text=Call')
for (const v of ['4', '1', '3', 'Water through ceiling']) { await page.fill('input[aria-label="USSD reply"]', v); await page.click('button:has-text("Send")') }
log('ussd repair:', (await page.locator('.whitespace-pre-wrap').textContent()).replace(/\n/g, ' / '))
await page.screenshot({ path: `${shots}/ussd-done.png` })

// 6. Tenant app sign-in and pay
await page.goto(url + '#tenant-app')
await page.fill('input[aria-label="Phone number"]', '0999124521'); await page.click('text=Send PIN')
const pin = await page.locator('b.font-mono').textContent(); await page.fill('input[aria-label="One-time PIN"]', pin); await page.click('button:has-text("Verify")')
await page.waitForSelector('text=Amount due'); await page.screenshot({ path: `${shots}/tenant-home.png` })
await page.locator('nav button:has-text("Pay")').click(); await page.fill('input[inputmode=numeric]', '20000'); await page.locator('button:has-text("Pay MWK")').click(); await page.waitForTimeout(1800)
log('app pay:', await page.locator('text=/Paid. Receipt/').textContent())
await page.locator('nav button:has-text("Alerts")').click(); await page.waitForSelector('text=Payment received'); await page.screenshot({ path: `${shots}/tenant-alerts.png` }); log('app alerts:', await page.locator('[role=tablist] + div button').count())
// 6b. Chichewa: switch the app language, check the dashboard and alerts, then switch back
await page.locator('nav button:has-text("Home")').click()
await page.locator('[role=radiogroup] button:has-text("NY")').click(); await page.waitForSelector('text=Lipirani tsopano')
await page.locator('nav button:has-text("Zidziwitso")').click(); await page.waitForSelector('text=Malipiro alandiridwa'); await page.screenshot({ path: `${shots}/tenant-chichewa.png` }); log('chichewa:', await page.locator('h2').first().textContent())
await page.locator('[role=radiogroup] button:has-text("EN")').click(); await page.waitForSelector('text=Notifications')
// USSD menu in Chichewa via 00
await page.goto(url + '#ussd'); await page.click('text=Call'); await page.fill('input[aria-label="USSD reply"]', '00'); await page.click('button:has-text("Send")')
const ny = await page.locator('.whitespace-pre-wrap').textContent(); log('ussd 00:', ny.split('\n')[0]); if (!/MHC (Nyumba|Housing)/.test(ny)) errors.push('USSD language switch failed')
await page.goto(url + '#tenant-app/houses'); await page.reload(); await page.waitForSelector('text=Houses available'); await page.screenshot({ path: `${shots}/tenant-houses.png` })
await page.locator('li > button').first().click(); await page.click('text=Apply for this house'); log('houses apply preset:', await page.locator('text=/Applying after viewing/').textContent())

// 7. Maintenance flow with approval limit (maintenance officer)
await page.goto(url + '#maintenance')
await page.selectOption('select[aria-label="Switch user and role"] >> nth=0', { label: 'Agnes Kachali (Maintenance officer)' })
await page.locator('div:has(> div > span:text-is("Reported")) button').first().click()
await page.locator('label:has-text("Inspection estimate") input').fill('650000'); await page.click('button:has-text("Mark as inspected")'); log('inspect:', await toast())
await page.click('button:has-text("Mark as approved")'); log('approve over limit:', await toast())
await page.keyboard.press('Escape')

// 8. Sales: approve price as manager and sign
await page.goto(url + '#sales')
await page.selectOption('select[aria-label="Switch user and role"] >> nth=0', { label: 'Ruth Kalua (Manager)' })
await page.locator('tr:has-text("Tenant-purchase") button').first().click()
await page.click('text=Approve price (Manager)'); log('price below valuation:', await toast())
await page.locator('label:has-text("Approval note") input').fill('Sitting-tenant discount per Board policy'); await page.click('text=Approve price (Manager)'); log('price ok:', await toast())
await page.click('text=E-sign sale agreement'); log('agreement:', await toast())
await page.screenshot({ path: `${shots}/sale.png` })
await page.keyboard.press('Escape')

// 9. Ledger control totals
await page.goto(url + '#ledger'); await page.click('role=tab[name="Trial balance and control"]')
log('control:', (await page.locator('td:has-text("In balance"), td:has-text("Exception")').allTextContents()).join(','))
await page.screenshot({ path: `${shots}/ledger-tb.png` })
// 10. Mobile layout
await page.setViewportSize({ width: 390, height: 844 }); await page.goto(url + '#dashboard'); await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/mobile-dashboard.png` })
log('ERRORS:', errors.length ? errors : 'none')
await browser.close()
if (errors.length) process.exit(1)
