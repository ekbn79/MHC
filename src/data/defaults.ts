import type { Config } from '../lib/types'

// Default configuration. Every value here can be changed on the Settings screen and is described
// in the configuration guide. Chichewa texts are drafts for MHC's translators to confirm.
export const defaultConfig = (): Config => ({
  orgName: 'Malawi Housing Corporation', shortName: 'MHC', currency: 'MWK', ussdCode: '*455#',
  billingDay: 25, dueDay: 5, penaltyPct: 5,
  reminderStages: [
    { id: 's1', day: 1, label: 'Friendly reminder', channels: ['SMS', 'Push'], template: 'reminder1' },
    { id: 's5', day: 5, label: 'Due today', channels: ['SMS'], template: 'due' },
    { id: 's7', day: 7, label: 'Overdue notice', channels: ['SMS', 'Email'], template: 'overdue' },
    { id: 's15', day: 15, label: 'Second notice', channels: ['SMS', 'Email'], template: 'second' },
    { id: 's30', day: 30, label: 'Final notice and penalty', channels: ['SMS', 'Email', 'Letter'], template: 'final', action: 'penalty' },
    { id: 's60', day: 60, label: 'Legal escalation', channels: ['SMS', 'Letter'], template: 'legal', action: 'case' },
  ],
  templates: [
    { id: 'bill', name: 'Monthly bill', en: 'MHC: Your rent for {month} is MWK {amount}. Acc {acc}. Pay by {due} via Airtel Money ({airtel}) or Mpamba ({mpamba}), or dial {ussd}.', ny: 'MHC: Lendi yanu ya {month} ndi MWK {amount}. Akaunti {acc}. Lipirani pofika {due} pa Airtel Money ({airtel}) kapena Mpamba ({mpamba}), kapena imbani {ussd}.' },
    { id: 'reminder1', name: 'Friendly reminder', en: 'MHC: Reminder: MWK {amount} due by the 5th. Acc {acc}. Dial {ussd} to pay.', ny: 'MHC: Chikumbutso: MWK {amount} ikuyenera kulipidwa pofika pa 5. Akaunti {acc}. Imbani {ussd} kuti mulipire.' },
    { id: 'due', name: 'Due today', en: 'MHC: Rent of MWK {amount} is due today. Acc {acc}.', ny: 'MHC: Lendi ya MWK {amount} ikuyenera kulipidwa lero. Akaunti {acc}.' },
    { id: 'overdue', name: 'Overdue notice', en: 'MHC: Your account {acc} is overdue by MWK {amount}. Pay now or set up a payment plan on {ussd}.', ny: 'MHC: Akaunti yanu {acc} yachedwa ndi MWK {amount}. Lipirani tsopano kapena pemphani ndondomeko yolipira pa {ussd}.' },
    { id: 'second', name: 'Second notice', en: 'MHC: Account {acc} is 15 days overdue (MWK {amount}). A penalty applies from the 30th per your lease.', ny: 'MHC: Akaunti {acc} yachedwa masiku 15 (MWK {amount}). Chilango chidzayamba pa 30 malinga ndi pangano lanu.' },
    { id: 'final', name: 'Final notice', en: 'MHC: Final notice. Account {acc} owes MWK {amount} including a late penalty. Contact your estates office.', ny: 'MHC: Chidziwitso chomaliza. Akaunti {acc} ili ndi ngongole ya MWK {amount} kuphatikiza chilango. Lumikizanani ndi ofesi ya MHC.' },
    { id: 'legal', name: 'Legal escalation', en: 'MHC: Account {acc} owes MWK {amount}. A demand letter has been issued and your case passed to Estates and Legal.', ny: 'MHC: Akaunti {acc} ili ndi ngongole ya MWK {amount}. Kalata yofuna malipiro yatumizidwa ndipo nkhani yanu yapita ku gawo la malamulo.' },
    { id: 'receipt', name: 'Payment receipt', en: 'MHC: Payment of MWK {amount} received. Ref {ref}. Receipt {receipt}. Balance MWK {balance}. Zikomo!', ny: 'MHC: Talandira MWK {amount}. Ref {ref}. Risiti {receipt}. Ngongole yotsala MWK {balance}. Zikomo!' },
    { id: 'app_received', name: 'Application received', en: 'MHC: Application {ref} received and your ID is verified. Waiting-list position: {pos}. Track on {ussd} option 6.', ny: 'MHC: Pempho {ref} lalandiridwa ndipo chiphaso chanu chatsimikizidwa. Muli pa nambala {pos} pa mndandanda. Onani pa {ussd} njira 6.' },
    { id: 'app_failed', name: 'Application not accepted', en: 'MHC: Your application could not be accepted. {reason} Please visit an MHC office with your national ID.', ny: '' },
    { id: 'offer', name: 'Allocation offer', en: 'MHC: Good news! You are offered {unit} at MWK {rent}/month (ref {ref}). Accept within 14 days in the app, on {ussd} or at your MHC office.', ny: 'MHC: Nkhani yabwino! Mwapatsidwa {unit} pa MWK {rent} pa mwezi (ref {ref}). Vomerezani pasanathe masiku 14.' },
    { id: 'welcome', name: 'Lease activated', en: 'MHC: Welcome {name}. Your lease for {unit} is active. Account {acc}. Deposit due MWK {deposit}. Use your account number to pay on Airtel Money or Mpamba.', ny: '' },
    { id: 'instalment', name: 'Sale instalment', en: 'MHC: Instalment {n} of {of}, MWK {amount}, is due. Sale acc {acc}.', ny: '' },
    { id: 'repair_ack', name: 'Repair logged', en: 'MHC: Repair request {ref} logged ({priority}). Target date {due}. Track on {ussd} option 4.', ny: 'MHC: Pempho lokonza {ref} lalembedwa ({priority}). Tsiku lomaliza {due}. Onani pa {ussd} njira 4.' },
    { id: 'repair_done', name: 'Repair completed', en: 'MHC: Repair {ref} is complete. Please confirm and rate the work in the app or on {ussd} option 4.', ny: '' },
    { id: 'plan_ok', name: 'Payment plan approved', en: 'MHC: Payment plan approved for acc {acc}: {months} payments of MWK {amount} on top of monthly rent.', ny: '' },
    { id: 'plan_no', name: 'Payment plan declined', en: 'MHC: Your payment plan request for acc {acc} was not approved. Please contact your estates office.', ny: '' },
    { id: 'sale_signed', name: 'Sale agreement signed', en: 'MHC: Sale agreement {ref} signed. Sale account {acc}. Deposit due MWK {deposit}.', ny: '' },
    { id: 'moveout', name: 'Lease ended', en: 'MHC: Lease {acc} has ended. Deposit refund MWK {refund} by {channel}. Remaining balance MWK {balance}.', ny: '' },
    { id: 'otp', name: 'One-time PIN', en: 'MHC: Your one-time PIN is {otp}. It expires in 5 minutes. Do not share it.', ny: 'MHC: Nambala yanu yachinsinsi ndi {otp}. Itha ntchito pakatha mphindi 5.' },
    { id: 'ministatement', name: 'Mini statement', en: 'MHC: Acc {acc} last transactions: {list}. Balance MWK {balance}.', ny: '' },
  ],
  rentBands: [
    { code: 'A', label: 'Low-cost 2-bedroom', monthly: 95000 },
    { code: 'B', label: 'Medium 3-bedroom', monthly: 140000 },
    { code: 'C', label: 'Area 47 2-bedroom', monthly: 180000 },
    { code: 'D', label: 'High-cost 3-4 bedroom', monthly: 280000 },
    { code: 'E', label: 'Commercial shop / office', monthly: 350000 },
    { code: 'F', label: 'Flat 1-2 bedroom', monthly: 120000 },
    { code: 'P', label: 'Plot ground rent (per year)', monthly: 120000 },
  ],
  sla: { Emergency: 24, Urgent: 168, Routine: 720 },
  maintenanceApprovalLimit: 500000, writeOffLimit: 0,
  merchant: { airtel: '455455', mpamba: '455400', bankAccount: '1001234567', bankName: 'National Bank of Malawi' },
  mobileMoneyFeePct: 1,
  scoring: { incomeLow: 40, incomeMiddle: 25, incomeHigh: 10, perHouseholdMember: 4, maxHousehold: 8, perMonthWaiting: 1, employerScheme: 10 },
  accounting: { system: 'QuickBooks Online', mode: 'Real time' },
  integrations: {
    nris: { mode: 'Mock', endpoint: 'https://api.nrb.gov.mw/verify/v1', credentialRef: 'vault:mhc/nris', enabled: true },
    airtel: { mode: 'Mock', endpoint: 'https://openapi.airtel.africa', credentialRef: 'vault:mhc/airtel', enabled: true },
    mpamba: { mode: 'Mock', endpoint: 'https://mpamba-aggregator.example.mw/api', credentialRef: 'vault:mhc/mpamba', enabled: true },
    bank: { mode: 'Mock', endpoint: 'sftp://statements.bank.example.mw', credentialRef: 'vault:mhc/bank', enabled: true },
    sms: { mode: 'Mock', endpoint: 'https://sms-aggregator.example.mw/send', credentialRef: 'vault:mhc/sms', enabled: true },
    ussd: { mode: 'Mock', endpoint: 'https://ussd-aggregator.example.mw/callback', credentialRef: 'vault:mhc/ussd', enabled: true },
    email: { mode: 'Mock', endpoint: 'smtp://smtp.office365.com:587', credentialRef: 'vault:mhc/smtp', enabled: true },
    accounting: { mode: 'Mock', endpoint: 'https://quickbooks.api.intuit.com', credentialRef: 'vault:mhc/accounting', enabled: true },
    lmis: { mode: 'Mock', endpoint: 'https://lmis.lands.gov.mw/api', credentialRef: 'vault:mhc/lmis', enabled: true },
  },
  nrisOutage: false,
})

export const INTEGRATION_NAMES: Record<string, string> = {
  nris: 'NRB / NRIS national ID', airtel: 'Airtel Money', mpamba: 'TNM Mpamba', bank: 'Bank statements (NBM)', sms: 'SMS gateway',
  ussd: 'USSD aggregator', email: 'Email (SMTP / Microsoft 365)', accounting: 'Accounting revenue module', lmis: 'National LMIS / Lands registry',
}
export const CONTRACTORS = ['MHC in-house team (Lilongwe)', 'MHC in-house team (Blantyre)', 'Chikoti Builders Ltd', 'Mzuzu Plumbing & Electrical', 'Zomba Roofing Works']
export const REPAIR_CATEGORIES = ['Plumbing / water', 'Electrical', 'Roof leak', 'Doors and windows', 'Sewer / drainage', 'Painting', 'Security / burglar bars', 'Other']
