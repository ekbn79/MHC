// React binding: one in-memory state, persisted to the browser's localStorage when available.
// In production this module is replaced by API calls to the MHC-MIS backend (see configuration guide).
import { useSyncExternalStore } from 'react'
import type { State } from '../lib/types'
import { seed } from '../data/seed'
import { RuleError } from './engine'
import { mockRegistry } from '../integrations/adapters'

const KEY = 'mhc-mis-prototype-v1'
let state: State
const listeners = new Set<() => void>()
let storageOk = true

function rebuildRegistry(s: State) { for (const p of s.persons) if (p.nrisStatus !== 'Failed' && !mockRegistry.has(p.nationalId)) mockRegistry.set(p.nationalId, { name: p.name, dob: p.dob }) }

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) { const s = JSON.parse(raw) as State; if (s.version === 1) { rebuildRegistry(s); return s } }
  } catch { /* storage unavailable: run in memory */ }
  return seed()
}
state = load()

let saveTimer: number | undefined
function persist() {
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true } catch { storageOk = false }
  }, 300)
}
const emit = () => listeners.forEach(l => l())
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l) }

export const getState = () => state
export const useStore = () => useSyncExternalStore(subscribe, () => state)
export const storageAvailable = () => storageOk

// Run a business action. Rule violations become a red toast instead of an exception.
export function act<T>(fn: (s: State) => T, okMsg?: string | ((r: T) => string)): T | undefined {
  try {
    const r = fn(state)
    state = { ...state }
    persist(); emit()
    if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg, 'ok')
    return r
  } catch (e) {
    state = { ...state }; emit()
    toast(e instanceof RuleError ? e.message : 'Unexpected error: ' + (e as Error).message, 'error')
    if (!(e instanceof RuleError)) console.error(e)
    return undefined
  }
}
export function resetDemo() { mockRegistry.clear(); state = seed(); rebuildRegistry(state); persist(); emit(); toast('Demo data reset to the seeded sample.', 'ok') }
export function replaceState(s: State) { state = s; rebuildRegistry(s); persist(); emit() }

// ---------- UI state (not persisted) ----------
export type Drawer = { type: 'account'; id: string } | { type: 'unit'; id: string } | { type: 'person'; id: string } | { type: 'maint'; id: string } | { type: 'sale'; id: string } | { type: 'doc'; id: string } | null
type Toast = { id: number; text: string; kind: 'ok' | 'error' }
let ui: { drawer: Drawer; stack: Drawer[]; toasts: Toast[] } = { drawer: null, stack: [], toasts: [] }
const uiListeners = new Set<() => void>()
const uiEmit = () => { ui = { ...ui }; uiListeners.forEach(l => l()) }
export const useUi = () => useSyncExternalStore(l => { uiListeners.add(l); return () => uiListeners.delete(l) }, () => ui)
export function open(d: Drawer) { if (ui.drawer && d) ui.stack = [...ui.stack, ui.drawer]; ui.drawer = d; uiEmit() }
export function back() { ui.drawer = ui.stack[ui.stack.length - 1] || null; ui.stack = ui.stack.slice(0, -1); uiEmit() }
export function closeAll() { ui.drawer = null; ui.stack = []; uiEmit() }
let tid = 0
export function toast(text: string, kind: 'ok' | 'error' = 'ok') {
  const t = { id: ++tid, text, kind }; ui.toasts = [...ui.toasts, t].slice(-3); uiEmit()
  setTimeout(() => { ui.toasts = ui.toasts.filter(x => x.id !== t.id); uiEmit() }, kind === 'error' ? 7000 : 4000)
}
