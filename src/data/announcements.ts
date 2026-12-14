// Sample announcements MHC would push to tenants (all estates, or one estate), in English and Chichewa.
// Dates are relative to today so the demo stays fresh. The Chichewa is a draft for MHC's translators to confirm.
import { addDays, now } from '../lib/format'
import type { Lang } from './languages'

type Text = { title: string; body: string }
export type Announcement = { id: string; estateId?: string; at: string; tone: 'info' | 'warn' } & Record<Lang, Text>

export const announcements = (): Announcement[] => {
  const t = now()
  return [
    { id: 'an-water', estateId: 'e-LL47', at: addDays(t, -1), tone: 'warn',
      en: { title: 'Water interruption on Saturday', body: 'The Water Board will repair the main pipe in Area 47. Expect no water from 08:00 to 14:00 on Saturday. Please store water.' },
      ny: { title: 'Madzi adzasowa Loweruka', body: 'Bungwe la madzi lidzakonza paipi yaikulu ku Area 47. Sipadzakhala madzi kuyambira 08:00 mpaka 14:00 Loweruka. Chonde sungani madzi.' } },
    { id: 'an-holiday', at: addDays(t, -3), tone: 'info',
      en: { title: 'Offices closed for the holidays', body: 'MHC offices close on 25 and 26 December and 1 January. Pay by Airtel Money, TNM Mpamba or *455# at any time.' },
      ny: { title: 'Maofesi atsekedwa pa maholide', body: 'Maofesi a MHC adzatsekedwa pa 25 ndi 26 Disembala komanso pa 1 Januwale. Mutha kulipira nthawi iliyonse kudzera pa Airtel Money, TNM Mpamba kapena *455#.' } },
    { id: 'an-fumigation', estateId: 'e-BTNM', at: addDays(t, -5), tone: 'info',
      en: { title: 'Fumigation of Namiwawa blocks', body: 'Contractors will fumigate blocks A to C next week. Your estate officer will confirm your day by SMS.' },
      ny: { title: 'Kupopera mankhwala ku Namiwawa', body: 'Makontrakitala adzapopera mankhwala opha tizilombo m\'mabulogu A mpaka C sabata yamawa. Woyang\'anira dera lanu adzakudziwitsani tsiku lanu ndi SMS.' } },
    { id: 'an-app', at: addDays(t, -9), tone: 'info',
      en: { title: 'New: the MHC tenant app', body: 'See your balance, pay rent, report repairs with photos and get alerts on your phone.' },
      ny: { title: 'Chatsopano: pulogalamu ya obwereka nyumba za MHC', body: 'Onani ngongole yanu, lipirani lendi, nenani za kukonza ndi zithunzi, ndipo landirani zidziwitso pa foni yanu.' } },
  ]
}
