import { useState } from 'react'
import { Languages, LocateFixed } from 'lucide-react'
import { LANGUAGES } from '../data/languages'
import { useLang, chooseLang, detectFromLocation } from './lang'
import { cx } from '../components/ui'

/** Compact EN / NY switch for the dark app header. */
export function LangToggle({ onPick }: { onPick?: (l: 'en' | 'ny') => void }) {
  const { lang, t } = useLang()
  return <div role="radiogroup" aria-label={t.language} className="flex items-center rounded-full bg-white/10 p-0.5 text-[11px] font-semibold">
    {LANGUAGES.map(l => <button key={l.code} role="radio" aria-checked={lang === l.code} title={l.native} onClick={() => { chooseLang(l.code); onPick?.(l.code) }} className={cx('rounded-full px-2 py-0.5', lang === l.code ? 'bg-white text-[#0f1b2d]' : 'text-slate-300')}>{l.code.toUpperCase()}</button>)}
  </div>
}

/** Where the current language came from, with a button to detect it from the phone's location. */
export function LangSource({ detect = true }: { detect?: boolean }) {
  const { source, district, t } = useLang()
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const f = t.langFrom
  const why = source === 'district' || source === 'location' || source === 'network' ? f[source](district || '') : f[source]
  return <div className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] text-slate-600 space-y-1">
    <div className="flex items-center gap-1.5"><Languages size={14} className="shrink-0" /><span><b>{t.language}: {t.langName}</b> · {why}</span></div>
    {detect && <button disabled={busy} className="flex items-center gap-1 text-brand-700 underline disabled:opacity-60" onClick={async () => { setBusy(true); setErr(''); const r = await detectFromLocation(); setBusy(false); if (r !== 'ok') setErr(r === 'outside' ? t.outsideMalawi : t.noLocation) }}><LocateFixed size={13} />{busy ? t.detecting : t.detect}</button>}
    {err && <div className="text-flag">{err}</div>}
  </div>
}
