// The tenant app's current language, and the language detector.
// Order of precedence: a language the user picked on this device > the tenant's language on their MHC record >
// the district they live in or are applying for > the phone's location (on request) > the phone's language settings > English.
import { useSyncExternalStore } from 'react'
import { type Lang, districtOfCity, nearestDistrict } from '../data/languages'
import { STRINGS } from './strings'

export type LangSource = 'choice' | 'record' | 'district' | 'location' | 'network' | 'phone' | 'default'
export interface LangState { lang: Lang; source: LangSource; district?: string }

const KEY = 'mhc-tenant-lang'
const rank: Record<LangSource, number> = { choice: 6, location: 5, record: 4, district: 3, network: 3, phone: 1, default: 0 }

function fromPhone(): LangState {
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language]
    if (langs.some(l => /^(ny|nya)\b/i.test(l))) return { lang: 'ny', source: 'phone' }
  } catch { /* no navigator */ }
  return { lang: 'en', source: 'default' }
}
function load(): LangState {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && (v.lang === 'en' || v.lang === 'ny')) return v } catch { /* storage off */ }
  return fromPhone()
}
let cur = load()
const listeners = new Set<() => void>()
const set = (v: LangState, persist: boolean) => {
  cur = v
  if (persist) try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* storage off */ }
  listeners.forEach(f => f())
}
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }

export const getLang = () => cur
export function useLang() {
  const st = useSyncExternalStore(subscribe, () => cur)
  return { ...st, t: STRINGS[st.lang] }
}
/** The user picked a language: it wins over every detected one and is kept on this device. */
export const chooseLang = (lang: Lang) => set({ lang, source: 'choice' }, true)
/** A detected language applies only if nothing stronger has set the language. */
export function suggestLang(v: LangState) {
  if (rank[v.source] < rank[cur.source]) return false
  set(v, v.source === 'location')
  return true
}
/** When a tenant signs out, drop what we learnt from their record but keep a choice or location. */
export function resetDetected() { if (rank[cur.source] < rank.location) set(load(), false) }

/** Language for a district or town name, from the district table. */
export function languageForPlace(cityOrDistrict: string): LangState | undefined {
  const d = districtOfCity(cityOrDistrict); return d && { lang: d.lang, source: 'district', district: d.name }
}
/** Ask the phone where it is, then pick the language of the nearest district. */
export function detectFromLocation(): Promise<'ok' | 'outside' | 'error'> {
  return new Promise(res => {
    if (!navigator.geolocation) return res('error')
    navigator.geolocation.getCurrentPosition(p => {
      const d = nearestDistrict(p.coords.latitude, p.coords.longitude)
      if (!d) return res('outside')
      suggestLang({ lang: d.lang, source: 'location', district: d.name }); res('ok')
    }, () => res('error'), { timeout: 10000, maximumAge: 600000 })
  })
}
