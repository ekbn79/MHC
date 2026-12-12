// Sample announcements MHC would push to tenants (all estates, or one estate). Dates are relative to today so the demo stays fresh.
import { addDays, now } from '../lib/format'

export interface Announcement { id: string; estateId?: string; title: string; body: string; at: string; tone: 'info' | 'warn' }

export const announcements = (): Announcement[] => {
  const t = now()
  return [
    { id: 'an-water', estateId: 'e-LL47', title: 'Water interruption on Saturday', body: 'The Water Board will repair the main pipe in Area 47. Expect no water from 08:00 to 14:00 on Saturday. Please store water.', at: addDays(t, -1), tone: 'warn' },
    { id: 'an-holiday', title: 'Offices closed for the holidays', body: 'MHC offices close on 25 and 26 December and 1 January. Pay by Airtel Money, TNM Mpamba or *455# at any time.', at: addDays(t, -3), tone: 'info' },
    { id: 'an-fumigation', estateId: 'e-BTNM', title: 'Fumigation of Namiwawa blocks', body: 'Contractors will fumigate blocks A to C next week. Your estate officer will confirm your day by SMS.', at: addDays(t, -5), tone: 'info' },
    { id: 'an-app', title: 'New: the MHC tenant app', body: 'See your balance, pay rent, report repairs with photos and get alerts on your phone.', at: addDays(t, -9), tone: 'info' },
  ]
}
