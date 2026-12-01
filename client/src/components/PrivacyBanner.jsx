import { useState } from 'react'

const key = 'kotnex_cookie_preferences_v1'
const defaults = { essential: true, functional: false, analytics: false, marketing: false }

export default function PrivacyBanner() {
  const [preferences, setPreferences] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } })
  const [manage, setManage] = useState(false)
  const [draft, setDraft] = useState(preferences || defaults)
  if (preferences) return null
  function save(next) { try { localStorage.setItem(key, JSON.stringify({ ...next, essential: true, updatedAt: new Date().toISOString() })) } catch { /* Privacy mode can disable storage. */ } setPreferences(next) }
  return <aside className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-xl border border-[#e3c7b7] bg-white p-5 shadow-2xl sm:bottom-5" aria-label="Cookie preferences">
    <h2 className="text-lg font-black text-slate-950">Your privacy choices</h2><p className="mt-2 text-sm leading-6 text-slate-600">We use essential cookies to run the store. Optional functional, analytics and marketing cookies are used only with your choice.</p>
    {manage && <div className="mt-4 grid gap-2 sm:grid-cols-3">{[['functional', 'Functional'], ['analytics', 'Analytics'], ['marketing', 'Marketing']].map(([id, label]) => <label key={id} className="flex items-center gap-2 rounded-lg bg-sand-50 p-3 text-sm font-bold"><input type="checkbox" checked={draft[id]} onChange={(event) => setDraft({ ...draft, [id]: event.target.checked })} className="h-4 w-4 accent-brand" />{label}</label>)}</div>}
    <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => save({ ...defaults, functional: true, analytics: true, marketing: true })} className="btn-primary px-4 py-2 text-sm">Accept all</button><button onClick={() => save(defaults)} className="btn-secondary px-4 py-2 text-sm">Reject non-essential</button><button onClick={() => manage ? save(draft) : setManage(true)} className="px-3 py-2 text-sm font-bold text-slate-700 hover:text-brand">{manage ? 'Save preferences' : 'Manage preferences'}</button></div>
  </aside>
}