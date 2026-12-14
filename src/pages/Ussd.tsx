import { useMemo, useState } from 'react'
import { useStore, act, getState } from '../store/store'
import * as E from '../store/engine'
import { Card, PageHeader, Select, Note, cx } from '../components/ui'
import { fmtDate, fmtDateTime } from '../lib/format'
import { REPAIR_CATEGORIES } from '../data/defaults'
import { STRINGS, fmtDateL } from '../i18n/strings'
import { DISTRICTS } from '../data/languages'

type Sess = { step: string; acc?: string; lang: 'en' | 'ny'; amount?: number; wallet?: 'Airtel Money' | 'TNM Mpamba'; cat?: string; email?: string }
const T = { en: STRINGS.en.ussd, ny: STRINGS.ny.ussd }

export default function Ussd() {
  const s = useStore()
  const phones = useMemo(() => {
    const ten = s.leases.filter(l => l.status === 'Active').slice(0, 12).map(l => { const p = s.persons.find(x => x.id === l.personId)!; return { phone: p.phone, label: `${p.name} (tenant ${l.accNo}, balance ${E.mwkPlain(Math.max(0, E.balance(s, l.accNo)))})` } })
    const app = s.applications.filter(a => a.status === 'Waiting').slice(0, 2).map(a => { const p = s.persons.find(x => x.id === a.personId)!; return { phone: p.phone, label: `${p.name} (applicant ${a.ref})` } })
    return [...ten, ...app, { phone: '0888000111', label: 'Unregistered number' }]
  }, [s.leases.length, s.applications.length])
  const [phone, setPhone] = useState(phones[0].phone)
  const [cell, setCell] = useState('Lilongwe') // district of the mobile mast, as the USSD aggregator reports it
  const [dial, setDial] = useState(s.config.ussdCode)
  const [sess, setSess] = useState<Sess | null>(null)
  const [screen, setScreen] = useState(''); const [ended, setEnded] = useState(false); const [input, setInput] = useState('')
  const person = s.persons.find(p => p.phone === phone)
  const linkedAcc = s.leases.find(l => l.personId === person?.id && l.status !== 'Ended')?.accNo

  const start = () => {
    if (dial.trim() !== s.config.ussdCode) { setScreen(T.en.unknownCode); setEnded(true); setSess({ step: 'end', lang: 'en' }); return }
    // Language detector: the caller's own choice on their MHC record, otherwise the language of the district they are calling from.
    const lang = person?.language || DISTRICTS.find(d => d.name === cell)?.lang || 'en'
    act(st => E.logInt(st, 'USSD aggregator', 'In', `Session ${st.config.ussdCode} opened from ${phone}${person ? '' : ` (${cell} district, ${lang === 'ny' ? 'Chichewa' : 'English'} menu)`}`, 'OK', 180))
    setSess({ step: 'main', lang, acc: linkedAcc }); setScreen(T[lang].menu); setEnded(false); setInput('')
  }
  const end = (text: string) => { setScreen(text); setEnded(true); setSess(x => x && { ...x, step: 'end' }) }
  const go = (next: Sess, text: string) => { setSess(next); setScreen(text); setInput('') }

  const send = () => {
    if (!sess) return
    const v = input.trim(); const st = getState(); const L = sess.lang; const U = T[L]; const fd = (d: string) => fmtDateL(L, d)
    const needAcc = (n: Sess, then: string) => { if (n.acc) return false; go({ ...n, step: 'askAcc:' + then }, T[L].acc); return true }
    const info = sess.acc ? E.validateAccount(st, sess.acc) : null
    switch (true) {
      case sess.step === 'main': {
        if (v === '00') return go({ ...sess, lang: L === 'en' ? 'ny' : 'en' }, T[L === 'en' ? 'ny' : 'en'].menu)
        if (['1', '2', '3', '4', '5'].includes(v) && needAcc(sess, v)) return
        return menu(v, sess)
      }
      case sess.step.startsWith('askAcc:'): {
        const ok = E.validateAccount(st, v); if (!ok) return end(U.accNotFound)
        return menu(sess.step.split(':')[1], { ...sess, acc: v })
      }
      case sess.step === 'pay': {
        if (v === '1') return go({ ...sess, step: 'wallet', amount: info!.due }, U.payWith)
        if (v === '2') return go({ ...sess, step: 'payOther' }, U.enterAmount)
        return end(U.invalidChoice)
      }
      case sess.step === 'payOther': { const a = Number(v.replace(/\D/g, '')); if (!a) return end(U.invalidAmount); return go({ ...sess, step: 'wallet', amount: a }, U.payWith) }
      case sess.step === 'wallet': { const w = v === '1' ? 'Airtel Money' : v === '2' ? 'TNM Mpamba' : null; if (!w) return end(U.invalidChoice); return go({ ...sess, step: 'pin', wallet: w }, U.confirmPay(E.mwkPlain(sess.amount!), sess.acc!, info?.name || '', w)) }
      case sess.step === 'pin': {
        if (!/^\d{4}$/.test(v)) return end(U.wrongPinFormat)
        const r = act(x => E.mobilePush(x, sess.wallet!, phone, sess.amount!, sess.acc!))
        return end(r?.status === 'Matched' ? U.paySent(E.mwkPlain(sess.amount!), r.receiptNo) : U.payFailed)
      }
      case sess.step === 'rep': {
        if (v === '1') return go({ ...sess, step: 'repCat' }, U.chooseProblem + '\n' + REPAIR_CATEGORIES.map((c, i) => `${i + 1}. ${STRINGS[L].repairCat[c] || c}`).join('\n'))
        if (v === '2') { const l = st.leases.find(x => x.accNo === sess.acc); const ms = st.maintenance.filter(m => m.unitId === l?.unitId).slice(0, 3); return end(ms.length ? ms.map(m => `${m.ref} ${STRINGS[L].repairCat[m.category] || m.category}: ${STRINGS[L].maintStatus[m.status] || m.status}`).join('\n') : U.noRepairs) }
        return end(U.invalidChoice)
      }
      case sess.step === 'repCat': { const c = REPAIR_CATEGORIES[Number(v) - 1]; if (!c) return end(U.invalidChoice); return go({ ...sess, step: 'repDesc', cat: c }, U.describe) }
      case sess.step === 'repDesc': {
        const l = st.leases.find(x => x.accNo === sess.acc)!; const p = st.persons.find(x => x.id === l.personId)!
        const m = act(x => E.createMaintenance(x, { unitId: l.unitId, accNo: l.accNo, category: sess.cat!, description: v || sess.cat!, priority: sess.cat === 'Doors and windows' ? 'Emergency' : ['Roof leak', 'Electrical', 'Plumbing / water'].includes(sess.cat!) ? 'Urgent' : 'Routine', channel: 'USSD', reportedBy: p.name }))
        return end(m ? U.repLogged(m.ref, U.priority[m.priority] || m.priority, fd(m.slaDue)) : U.repFailed)
      }
      case sess.step === 'plan': {
        const months = v === '1' ? 3 : v === '2' ? 6 : 0; if (!months) return end(U.invalidChoice)
        const l = st.leases.find(x => x.accNo === sess.acc)!
        const r = act(x => E.requestPlan(x, l.id, months, 'USSD'))
        return end(r ? U.planSent(months, E.mwkPlain(r.amount)) : U.planFailed)
      }
      case sess.step === 'appId': {
        const p = st.persons.find(x => x.nationalId === v.toUpperCase()); const a = st.applications.filter(x => x.personId === p?.id).pop()
        if (!a) return end(U.noApp)
        return end(U.appLine(a.ref, STRINGS[L].appStatus[a.status] || a.status) + (a.status === 'Waiting' ? U.appPos(E.queuePosition(st, a.id), st.estates.find(e => e.id === a.estateId)?.name || '') : '') + (a.status === 'Offered' ? U.appOffer(st.units.find(u => u.id === a.offeredUnitId)?.mhcNo || '') : ''))
      }
      case sess.step === 'email': { if (!/^\S+@\S+\.\S+$/.test(v)) return end(U.invalidEmail); return go({ ...sess, step: 'emailPin', email: v }, U.enterMhcPin) }
      case sess.step === 'emailPin': {
        const p = st.persons.find(x => x.phone === phone)
        if (!p || p.pin !== v) return end(U.wrongMhcPin)
        act(x => { const q = x.persons.find(y => y.id === p.id)!; q.email = sess.email!; E.audit(x, 'Contact updated via USSD', q.name, `Email set to ${sess.email}`) })
        return end(U.emailUpdated)
      }
    }
    end(U.ended)

    function menu(choice: string, n: Sess) {
      const st2 = getState(); const inf = n.acc ? E.validateAccount(st2, n.acc) : null
      if (choice === '1') { const last = st2.payments.find(p => p.accNo === n.acc && p.status === 'Matched'); act(x => E.logInt(x, 'USSD aggregator', 'In', `Balance enquiry ${n.acc} from ${phone}`, 'OK', 140)); return end(U.balance(n.acc!, inf!.name, E.mwkPlain(inf!.due)) + '\n' + (last ? U.lastPay(E.mwkPlain(last.amount), fd(last.receivedAt), last.channel) : U.noPayments)) }
      if (choice === '2') return go({ ...n, step: 'pay' }, U.payMenu(n.acc!, inf!.name, E.mwkPlain(inf!.due)))
      if (choice === '3') { const pr = st2.persons.find(p => p.id === inf!.info.person!.id)!; act(x => E.message(x, { person: pr, accNo: n.acc, template: 'ministatement', vars: { acc: n.acc!, list: x.txns.filter(t => t.accNo === n.acc).slice(-3).map(t => `${fmtDate(t.date)} ${t.debit ? '+' + E.mwkPlain(t.debit) : '-' + E.mwkPlain(t.credit)}`).join('; '), balance: E.mwkPlain(inf!.due) }, channels: ['SMS'] })); return end(U.miniSent) }
      if (choice === '4') return go({ ...n, step: 'rep' }, U.repMenu)
      if (choice === '5') { if (!inf!.due) return end(U.noArrears); return go({ ...n, step: 'plan' }, U.planMenu(E.mwkPlain(inf!.due))) }
      if (choice === '6') return go({ ...n, step: 'appId' }, U.enterId)
      if (choice === '7') return go({ ...n, step: 'email' }, U.enterEmail)
      if (choice === '0') return end(U.help)
      return end(U.invalidChoice)
    }
  }

  const inbox = s.messages.filter(m => m.to === phone && m.channel === 'SMS').slice(0, 8)
  return (
    <>
      <PageHeader title="USSD simulator" sub={<>Dial {s.config.ussdCode} as a tenant on a basic phone. Everything you do here (payments, repair requests, payment plans) goes through the same rules as the back office, and the SMS replies arrive in the phone's inbox.</>} />
      <div className="grid lg:grid-cols-[380px_minmax(0,1fr)] gap-6 items-start">
        <div className="mx-auto w-[340px] max-w-full rounded-[2.5rem] bg-[#1b1f27] p-4 shadow-2xl">
          <div className="rounded-[1.8rem] bg-[#cfe3c4] p-4 min-h-[480px] flex flex-col font-mono text-[14px] text-[#14210f]">
            <div className="flex justify-between text-[11px] opacity-70 mb-3"><span>{phone.startsWith('099') ? 'Airtel MW' : 'TNM'}</span><span>{phone}</span></div>
            {!sess ? (
              <div className="flex-1 flex flex-col justify-end gap-3">
                <input aria-label="Number to dial" value={dial} onChange={e => setDial(e.target.value)} className="bg-transparent text-2xl text-center outline-none border-b border-[#14210f]/30 pb-2" />
                <button onClick={start} className="rounded-xl bg-[#2b8a3e] text-white py-3 font-sans font-semibold">Call</button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col">
                <div className="flex-1 whitespace-pre-wrap leading-snug bg-white/50 rounded-lg p-3">{screen}</div>
                {!ended ? (
                  <form className="mt-3 flex flex-col gap-2" onSubmit={e => { e.preventDefault(); send() }}>
                    <input autoFocus aria-label="USSD reply" value={input} onChange={e => setInput(e.target.value)} className="bg-white rounded-lg px-3 py-2 outline-none text-base" />
                    <div className="grid grid-cols-2 gap-2 font-sans"><button type="button" onClick={() => setSess(null)} className="rounded-lg bg-[#14210f]/10 py-2">Cancel</button><button type="submit" className="rounded-lg bg-[#14210f] text-white py-2">Send</button></div>
                  </form>
                ) : <button onClick={() => setSess(null)} className="mt-3 rounded-lg bg-[#14210f] text-white py-2 font-sans">OK</button>}
              </div>
            )}
          </div>
        </div>
        <div className="space-y-4">
          <Card title="Who is dialling">
            <Select value={phone} onChange={e => { setPhone(e.target.value); setSess(null) }}>{phones.map(p => <option key={p.phone} value={p.phone}>{p.phone} · {p.label}</option>)}</Select>
            {!person && <label className="block mt-3 text-sm text-slate-700">Calling from (district of the mobile mast)<Select aria-label="Calling from district" value={cell} onChange={e => { setCell(e.target.value); setSess(null) }}>{(['Northern', 'Central', 'Southern'] as const).map(r => <optgroup key={r} label={`${r} Region`}>{DISTRICTS.filter(d => d.region === r).map(d => <option key={d.name} value={d.name}>{d.name} · {d.lang === 'ny' ? 'Chichewa' : 'English'}</option>)}</optgroup>)}</Select></label>}
            <div className="mt-3"><Note>{linkedAcc ? <>This number is linked to account <b>{linkedAcc}</b>, so the menu skips the account question.</> : 'This number is not linked to an account; the menu asks for an account number (or a national ID for option 6).'} Mobile money PIN: any 4 digits. MHC PIN for option 7: 1234.</Note></div>
            <div className="mt-2"><Note>Menu language: {person ? <>the caller's choice on their MHC record ({person.language === 'ny' ? 'Chichewa' : 'English'})</> : <>detected from the district the call comes from ({cell}: {DISTRICTS.find(d => d.name === cell)?.lang === 'ny' ? 'Chichewa' : 'English'})</>}. Callers can switch with 00 at the main menu.</Note></div>
          </Card>
          <Card title={`SMS inbox for ${phone}`}>
            {inbox.length ? <ul className="space-y-2">{inbox.map(m => <li key={m.id} className={cx('rounded-2xl rounded-tl-sm bg-slate-100 px-3 py-2 text-sm max-w-xl')}><div>{m.body}</div><div className="text-[11px] text-slate-500 mt-1">{fmtDateTime(m.sentAt)} · {m.template}</div></li>)}</ul> : <p className="text-sm text-slate-500">No SMS yet.</p>}
          </Card>
        </div>
      </div>
    </>
  )
}
