// Open Location Code (Plus Code) encoder, after the open-source reference implementation (Apache 2.0).
const ALPHABET = '23456789CFGHJMPQRVWX'
export function encodePlusCode(lat: number, lng: number, codeLength = 10): string {
  lat = Math.min(90, Math.max(-90, lat))
  if (lat === 90) lat -= 0.000125
  lng = ((((lng + 180) % 360) + 360) % 360) - 180
  let latVal = Math.floor((lat + 90) * 8000)
  let lngVal = Math.floor((lng + 180) * 8000)
  let code = ''
  for (let i = 0; i < 5; i++) {
    code = ALPHABET[lngVal % 20] + code; lngVal = Math.floor(lngVal / 20)
    code = ALPHABET[latVal % 20] + code; latVal = Math.floor(latVal / 20)
  }
  code = code.slice(0, 8) + '+' + code.slice(8)
  return code.slice(0, codeLength + 1)
}
