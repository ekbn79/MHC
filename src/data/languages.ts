// Languages the tenant channels speak, and the district-to-language table the language detector uses.
// To add a language later (for example Chitumbuka for the Northern Region):
//   1. add it to LANGUAGES, 2. add its strings in src/i18n/strings.ts and the USSD texts,
//   3. change `lang` for its districts below. Until then those districts fall back to English.
export type Lang = 'en' | 'ny'
export const LANGUAGES: { code: Lang; name: string; native: string }[] = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'ny', name: 'Chichewa', native: 'Chichewa' },
]
export type Region = 'Northern' | 'Central' | 'Southern'
export interface District { name: string; region: Region; lang: Lang; lat: number; lng: number; note?: string }

// All 28 districts of Malawi, with the approximate position of each district headquarters (boma),
// used to find the nearest district from a phone's location. Chichewa is the default in the Central
// and Southern regions. The Northern Region mostly speaks Chitumbuka, which is not in the app yet.
const N = 'Chitumbuka area: English until Chitumbuka is added'
export const DISTRICTS: District[] = [
  { name: 'Chitipa', region: 'Northern', lang: 'en', lat: -9.70, lng: 33.27, note: N },
  { name: 'Karonga', region: 'Northern', lang: 'en', lat: -9.93, lng: 33.93, note: N },
  { name: 'Rumphi', region: 'Northern', lang: 'en', lat: -11.02, lng: 33.86, note: N },
  { name: 'Mzimba', region: 'Northern', lang: 'en', lat: -11.46, lng: 34.02, note: N },
  { name: 'Nkhata Bay', region: 'Northern', lang: 'en', lat: -11.60, lng: 34.30, note: N },
  { name: 'Likoma', region: 'Northern', lang: 'en', lat: -12.06, lng: 34.73, note: N },
  { name: 'Kasungu', region: 'Central', lang: 'ny', lat: -13.03, lng: 33.48 },
  { name: 'Nkhotakota', region: 'Central', lang: 'ny', lat: -12.93, lng: 34.30 },
  { name: 'Ntchisi', region: 'Central', lang: 'ny', lat: -13.37, lng: 33.91 },
  { name: 'Dowa', region: 'Central', lang: 'ny', lat: -13.65, lng: 33.94 },
  { name: 'Salima', region: 'Central', lang: 'ny', lat: -13.78, lng: 34.46 },
  { name: 'Mchinji', region: 'Central', lang: 'ny', lat: -13.80, lng: 32.88 },
  { name: 'Lilongwe', region: 'Central', lang: 'ny', lat: -13.98, lng: 33.78 },
  { name: 'Dedza', region: 'Central', lang: 'ny', lat: -14.38, lng: 34.33 },
  { name: 'Ntcheu', region: 'Central', lang: 'ny', lat: -14.82, lng: 34.64 },
  { name: 'Mangochi', region: 'Southern', lang: 'ny', lat: -14.48, lng: 35.26 },
  { name: 'Balaka', region: 'Southern', lang: 'ny', lat: -14.99, lng: 34.96 },
  { name: 'Machinga', region: 'Southern', lang: 'ny', lat: -15.17, lng: 35.30 },
  { name: 'Zomba', region: 'Southern', lang: 'ny', lat: -15.39, lng: 35.32 },
  { name: 'Neno', region: 'Southern', lang: 'ny', lat: -15.40, lng: 34.65 },
  { name: 'Mwanza', region: 'Southern', lang: 'ny', lat: -15.60, lng: 34.52 },
  { name: 'Chiradzulu', region: 'Southern', lang: 'ny', lat: -15.70, lng: 35.18 },
  { name: 'Blantyre', region: 'Southern', lang: 'ny', lat: -15.79, lng: 35.01 },
  { name: 'Phalombe', region: 'Southern', lang: 'ny', lat: -15.80, lng: 35.65 },
  { name: 'Mulanje', region: 'Southern', lang: 'ny', lat: -16.03, lng: 35.50 },
  { name: 'Chikwawa', region: 'Southern', lang: 'ny', lat: -16.03, lng: 34.80 },
  { name: 'Thyolo', region: 'Southern', lang: 'ny', lat: -16.07, lng: 35.14 },
  { name: 'Nsanje', region: 'Southern', lang: 'ny', lat: -16.92, lng: 35.26 },
]
// Cities whose name is not their district's name
const CITY_DISTRICT: Record<string, string> = { Mzuzu: 'Mzimba' }
export const districtOfCity = (city: string) => DISTRICTS.find(d => d.name === (CITY_DISTRICT[city] || city))

/** Nearest district headquarters to a point. Returns undefined when the point is well outside Malawi. */
export function nearestDistrict(lat: number, lng: number) {
  if (lat > -9 || lat < -17.3 || lng < 32.5 || lng > 36.1) return undefined
  let best = DISTRICTS[0], bd = Infinity
  for (const d of DISTRICTS) { const k = (d.lat - lat) ** 2 + ((d.lng - lng) * Math.cos(lat * Math.PI / 180)) ** 2; if (k < bd) { bd = k; best = d } }
  return best
}
