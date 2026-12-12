import { useEffect, useState, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { X, ChevronLeft } from 'lucide-react'

export const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')

export function Card({ title, actions, children, className, pad = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cx('bg-white rounded-xl border border-slate-200 shadow-sm min-w-0', className)}>
      {(title || actions) && <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5 pb-2"><h3 className="font-semibold text-[15px]">{title}</h3><div className="flex flex-wrap gap-2">{actions}</div></header>}
      <div className={pad ? 'px-4 pb-4' : ''}>{children}</div>
    </section>
  )
}

export function Stat({ label, value, sub, tone = 'default', onClick }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'default' | 'good' | 'bad' | 'warn'; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className={cx('text-left bg-white rounded-xl border border-slate-200 shadow-sm px-4 py-3 min-w-0', onClick && 'hover:border-brand-500 cursor-pointer')}>
      <div className="text-[13px] text-slate-500">{label}</div>
      <div className={cx('text-xl font-semibold num mt-0.5', tone === 'good' && 'text-emerald-700', tone === 'bad' && 'text-flag', tone === 'warn' && 'text-amber-700')}>{value}</div>
      {sub && <div className="text-[13px] text-slate-500 mt-0.5">{sub}</div>}
    </button>
  )
}

const BADGE: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-800 ring-emerald-200', red: 'bg-red-50 text-red-800 ring-red-200', amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  blue: 'bg-brand-50 text-brand-700 ring-brand-100', gray: 'bg-slate-100 text-slate-700 ring-slate-200', purple: 'bg-violet-50 text-violet-800 ring-violet-200',
}
const AUTO: Record<string, string> = {
  Verified: 'green', Active: 'green', Matched: 'green', Occupied: 'green', Delivered: 'green', OK: 'green', Posted: 'green', Closed: 'green', Allocated: 'green', 'Title transferred': 'green', 'Paid in full': 'green', Approved: 'green', Completed: 'green', 'Cleared from suspense': 'green',
  Failed: 'red', Rejected: 'red', 'Duplicate rejected': 'red', Error: 'red', Emergency: 'red', Condemned: 'red', Ended: 'gray',
  'Pending verification': 'amber', Suspense: 'amber', Pending: 'amber', Queued: 'amber', Urgent: 'amber', Reported: 'amber', Notice: 'amber', Requested: 'amber', Offered: 'purple', Reserved: 'purple', 'For sale': 'purple', 'Under repair': 'amber',
  Vacant: 'blue', Waiting: 'blue', Draft: 'gray', Routine: 'gray', 'Not checked': 'gray', Sold: 'gray', Listed: 'blue', Application: 'blue', 'Price approved': 'purple', 'Agreement signed': 'purple', 'Paying instalments': 'blue', Inspected: 'blue', 'In progress': 'purple', Declined: 'gray',
}
export function Badge({ children, tone }: { children: ReactNode; tone?: keyof typeof BADGE }) {
  const t = tone || AUTO[String(children)] || 'gray'
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap', BADGE[t])}>{children}</span>
}

export function Btn({ children, onClick, kind = 'primary', size = 'md', type = 'button', disabled, title, className }: { children: ReactNode; onClick?: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'ghost'; size?: 'sm' | 'md'; type?: 'button' | 'submit'; disabled?: boolean; title?: string; className?: string }) {
  return (
    <button type={type} title={title} onClick={onClick} disabled={disabled} className={cx('inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
      size === 'sm' ? 'px-2.5 py-1.5 text-[13px] min-h-8' : 'px-3.5 py-2 text-sm min-h-10',
      kind === 'primary' && 'bg-brand-600 text-white hover:bg-brand-700', kind === 'secondary' && 'bg-white text-ink ring-1 ring-inset ring-slate-300 hover:bg-slate-50',
      kind === 'danger' && 'bg-flag text-white hover:bg-red-800', kind === 'ghost' && 'text-brand-700 hover:bg-brand-50', className)}>{children}</button>
  )
}

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return <label className={cx('block min-w-0', className)}><span className="block text-[13px] font-medium text-slate-700 mb-1">{label}</span>{children}{hint && <span className="block text-xs text-slate-500 mt-1">{hint}</span>}</label>
}
const inputCls = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 min-h-10 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none'
const base = (c?: string) => cx(/(^|\s)w-/.test(c || '') ? inputCls.replace('w-full ', '') : inputCls, c)
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={base(p.className)} />
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={base(p.className)} />
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={base(p.className)} />

export function Modal({ title, onClose, children, wide, footer }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 p-3 sm:p-8 overflow-y-auto" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={cx('bg-white rounded-xl shadow-xl w-full my-auto', wide ? 'max-w-4xl' : 'max-w-lg')} role="dialog" aria-modal="true">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3"><h2 className="font-semibold">{title}</h2><button aria-label="Close" onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100"><X size={18} /></button></div>
        <div className="p-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Sheet({ title, sub, onClose, onBack, children }: { title: ReactNode; sub?: ReactNode; onClose: () => void; onBack?: () => void; children: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <aside className="h-full w-full max-w-3xl bg-slate-50 shadow-2xl overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center gap-2 bg-white border-b border-slate-200 px-4 py-3">
          {onBack && <button aria-label="Back" onClick={onBack} className="p-2 rounded-lg hover:bg-slate-100"><ChevronLeft size={18} /></button>}
          <div className="min-w-0 flex-1"><h2 className="font-semibold truncate">{title}</h2>{sub && <div className="text-[13px] text-slate-500 truncate">{sub}</div>}</div>
          <button aria-label="Close" onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="p-4 space-y-4">{children}</div>
      </aside>
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-slate-200 mb-4" role="tablist">
      {tabs.map(t => <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)} className={cx('px-3 py-2 text-sm whitespace-nowrap border-b-2 -mb-px', value === t.id ? 'border-brand-600 text-brand-700 font-semibold' : 'border-transparent text-slate-600 hover:text-ink')}>{t.label}</button>)}
    </div>
  )
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight">{title}</h1>{sub && <p className="text-slate-600 mt-1 max-w-3xl">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Table({ head, children, empty, className }: { head: ReactNode[]; children: ReactNode; empty?: string; className?: string }) {
  const rows = Array.isArray(children) ? children.flat().filter(Boolean) : children ? [children] : []
  return (
    <div className={cx('overflow-x-auto', className)}>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-[12px] uppercase tracking-wide text-slate-500 border-b border-slate-200">{head.map((h, i) => <th key={i} className="py-2 pr-3 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
      {rows.length === 0 && <div className="text-center text-slate-500 py-8 text-sm">{empty || 'Nothing to show.'}</div>}
    </div>
  )
}
export const Td = ({ children, right, className, onClick }: { children?: ReactNode; right?: boolean; className?: string; onClick?: () => void }) => <td onClick={onClick} className={cx('py-2 pr-3 align-top', right && 'text-right num', onClick && 'cursor-pointer', className)}>{children}</td>
export const Link = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => <button type="button" onClick={onClick} className="text-brand-700 hover:underline font-medium text-left">{children}</button>

export function KV({ items }: { items: [string, ReactNode][] }) {
  return <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">{items.map(([k, v]) => <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>
}

export function CopyBtn({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return <Btn kind="secondary" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) } catch { setDone(false) } }}>{done ? 'Copied' : label}</Btn>
}

export function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  return <div className={cx('rounded-lg px-3 py-2 text-[13px]', tone === 'info' ? 'bg-brand-50 text-brand-700' : 'bg-amber-50 text-amber-900')}>{children}</div>
}
