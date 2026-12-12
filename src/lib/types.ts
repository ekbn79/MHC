// Domain model for MHC-MIS. One record per property and per person; every money event posts a journal.

export type ISODate = string // YYYY-MM-DD or YYYY-MM-DDTHH:mm

export type UnitKind = 'House' | 'Flat' | 'Shop' | 'Office' | 'Plot'
export type UnitStatus = 'Vacant' | 'Occupied' | 'Under repair' | 'Reserved' | 'For sale' | 'Sold' | 'Condemned'

export interface Estate {
  id: string; code: string; name: string; city: string; region: 'Northern' | 'Central' | 'Southern'
  lat: number; lng: number; plusCode: string; office: string
}

export interface Unit {
  id: string; mhcNo: string; estateId: string; block: string; number: string; kind: UnitKind
  bedrooms: number; sizeSqm: number; condition: 'A' | 'B' | 'C' | 'D'; rentBand: string
  monthlyRent: number; groundRentYear: number; status: UnitStatus
  lat: number; lng: number; plusCode: string; titleRef: string; valuation: number
}

export type NrisStatus = 'Verified' | 'Pending verification' | 'Failed' | 'Not checked'
export interface Person {
  id: string; nationalId: string; name: string; dob: ISODate; gender: 'F' | 'M'
  phone: string; email: string; language: 'en' | 'ny'; employer: string
  nrisStatus: NrisStatus; nrisRef: string; nrisCheckedAt: ISODate | ''; consentDocId?: string; pin: string
}

export type LeaseStatus = 'Draft' | 'Active' | 'Notice' | 'Ended'
export interface Lease {
  id: string; accNo: string; unitId: string; personId: string; start: ISODate; end: ISODate
  monthlyRent: number; deposit: number; status: LeaseStatus; signed: boolean
  incomeType: 'Rent' | 'Ground rent'
  paymentPlan?: { months: number; amount: number; status: 'Requested' | 'Approved' | 'Rejected'; requestedAt: ISODate; channel: string }
  arrearsCase?: { openedAt: ISODate; stage: string }
}

export type ApplicationStatus = 'Pending verification' | 'Waiting' | 'Offered' | 'Allocated' | 'Rejected' | 'Declined'
export interface Application {
  id: string; ref: string; personId: string; estateId: string; kind: UnitKind; bedrooms: number
  incomeBand: 'Low' | 'Middle' | 'High'; household: number; employerScheme: boolean
  channel: Channel; appliedAt: ISODate; score: number; status: ApplicationStatus
  offeredUnitId?: string; leaseId?: string; overrideReason?: string; approvedBy?: string; notes?: string
}

export type Channel = 'Office' | 'Web portal' | 'Mobile app' | 'USSD' | 'Call centre' | 'Email' | 'Inspection'
export type PayChannel = 'Airtel Money' | 'TNM Mpamba' | 'Bank' | 'Cash'

export type TxnType = 'Bill' | 'Penalty' | 'Payment' | 'Deposit bill' | 'Instalment' | 'Write-off' | 'Deposit refund' | 'Adjustment'
export interface AccountTxn {
  id: string; accNo: string; date: ISODate; type: TxnType; description: string
  debit: number; credit: number; ref: string; period?: string; journalId?: string
}

export interface Payment {
  id: string; txnId: string; channel: PayChannel; accNo: string; amount: number; msisdn: string
  receivedAt: ISODate; status: 'Matched' | 'Suspense' | 'Duplicate rejected' | 'Cleared from suspense'
  receiptNo: string; payerName: string; settled: boolean; fee: number; journalId?: string; narrative?: string
}

export type Priority = 'Emergency' | 'Urgent' | 'Routine'
export type MaintStatus = 'Reported' | 'Inspected' | 'Approved' | 'In progress' | 'Completed' | 'Closed'
export interface Maintenance {
  id: string; ref: string; unitId: string; accNo?: string; reportedBy: string; channel: Channel
  category: string; description: string; priority: Priority; status: MaintStatus
  estimate: number; actualCost: number; contractor: string; createdAt: ISODate; slaDue: ISODate
  approvedBy?: string; rating?: number; history: { at: ISODate; by: string; note: string }[]
}

export type SaleStatus = 'Listed' | 'Application' | 'Price approved' | 'Agreement signed' | 'Paying instalments' | 'Paid in full' | 'Title transferred'
export interface Sale {
  id: string; ref: string; unitId: string; accNo: string; buyerId?: string; kind: 'House sale' | 'Plot sale' | 'Tenant-purchase'
  listPrice: number; valuation: number; agreedPrice: number; depositPct: number; months: number
  status: SaleStatus; listedAt: ISODate; approvedBy?: string; approvalNote?: string
  titleTransfer?: { lodgedAt: ISODate; lmisRef: string; status: 'Lodged' | 'Registered' }
  developmentDeadline?: ISODate
}

export type OwnerType = 'unit' | 'person' | 'lease' | 'application' | 'maintenance' | 'sale' | 'estate'
export interface DocRecord {
  id: string; ownerType: OwnerType; ownerId: string; name: string; category: string
  mime: string; size: number; dataUrl?: string; html?: string; text: string
  uploadedAt: ISODate; uploadedBy: string; version: number; retention: string; legalHold: boolean
}

export interface Message {
  id: string; channel: 'SMS' | 'Email' | 'Push'; to: string; accNo?: string; subject?: string
  body: string; template: string; sentAt: ISODate; status: 'Delivered' | 'Queued' | 'Failed'; language: 'en' | 'ny'
}

export interface JournalLine { account: string; debit: number; credit: number; estateId?: string; accNo?: string }
export interface Journal {
  id: string; date: ISODate; ref: string; source: string; memo: string; lines: JournalLine[]
  glStatus: 'Posted' | 'Queued'; glRef: string; postedAt: ISODate
}

export interface IntegrationLog {
  id: string; at: ISODate; system: string; direction: 'Out' | 'In'; summary: string; status: 'OK' | 'Error' | 'Pending'; latencyMs: number
}

export interface AuditEntry { id: string; at: ISODate; user: string; role: string; action: string; entity: string; detail: string }

export type Role = 'Administrator' | 'Estates officer' | 'Billing officer' | 'Finance / cashier' | 'Maintenance officer' | 'Sales officer' | 'Manager'
export interface StaffUser { id: string; name: string; role: Role; office: string }

export interface ReminderStage { id: string; day: number; label: string; channels: ('SMS' | 'Email' | 'Push' | 'Letter')[]; template: string; action?: 'penalty' | 'case' }
export interface Template { id: string; name: string; en: string; ny: string }
export interface RentBand { code: string; label: string; monthly: number }

export interface Config {
  orgName: string; currency: 'MWK'; ussdCode: string; shortName: string
  billingDay: number; dueDay: number; penaltyPct: number
  reminderStages: ReminderStage[]; templates: Template[]; rentBands: RentBand[]
  sla: Record<Priority, number>; maintenanceApprovalLimit: number; writeOffLimit: number
  merchant: { airtel: string; mpamba: string; bankAccount: string; bankName: string }
  mobileMoneyFeePct: number
  scoring: { incomeLow: number; incomeMiddle: number; incomeHigh: number; perHouseholdMember: number; maxHousehold: number; perMonthWaiting: number; employerScheme: number }
  accounting: { system: 'QuickBooks Online' | 'Sage 300' | 'Odoo' | 'Pastel' | 'Microsoft Dynamics 365'; mode: 'Real time' | 'Daily file' }
  integrations: Record<string, { mode: 'Mock' | 'Live'; endpoint: string; credentialRef: string; enabled: boolean }>
  nrisOutage: boolean
}

export interface State {
  version: number; seededAt: ISODate
  config: Config; estates: Estate[]; units: Unit[]; persons: Person[]; leases: Lease[]
  applications: Application[]; txns: AccountTxn[]; payments: Payment[]; maintenance: Maintenance[]
  sales: Sale[]; docs: DocRecord[]; messages: Message[]; journals: Journal[]
  integrationLog: IntegrationLog[]; audit: AuditEntry[]; users: StaffUser[]; currentUserId: string
  counters: Record<string, number>
}
