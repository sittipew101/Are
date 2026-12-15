import type { Profile } from '../data/db'
import { db } from '../data/db'
import { changePlan, SESSION_MINUTES, updateProfile } from '../data/repo'
import { addDays, dayKey } from '../domain/dates'
import { th } from '../i18n/th'
import { MINUTES, SESSIONS } from './Onboarding'
import { saveFailed } from '../ui/toast'

export function Settings({ profile, onBack, onSources }: { profile: Profile; onBack: () => void; onSources: () => void }) {
  const toggle = (k: 'furigana' | 'romaji') => updateProfile({ settings: { ...profile.settings, [k]: !profile.settings[k] } }).catch(saveFailed)
  const reset = async () => {
    if (!confirm(th.settings.resetConfirm)) return
    await Promise.all(db.tables.map(t => t.clear())).catch(saveFailed)
  }
  return (
    <div className="flex flex-col gap-4">
      <button onClick={onBack} className="self-start text-slate-500">← {th.back}</button>
      <h1 className="text-2xl font-bold">{th.settings.title}</h1>
      {(['furigana', 'romaji'] as const).map(k => (
        <label key={k} className="flex h-14 items-center justify-between rounded-2xl bg-white px-4 shadow-sm">
          <span>{th.settings[k]}</span>
          <input type="checkbox" className="h-6 w-6 accent-shu-600" checked={profile.settings[k]} onChange={() => toggle(k)} />
        </label>
      ))}
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="mb-2">{th.settings.minutes}</div>
        <div className="grid grid-cols-6 gap-2">
          {MINUTES.map(m => (
            <button key={m} aria-pressed={m === profile.minutesPerDay} onClick={() => changePlan({ minutesPerDay: m }).catch(saveFailed)}
              className={`h-11 rounded-xl border-2 font-semibold ${m === profile.minutesPerDay ? 'border-shu-500 bg-shu-50 text-shu-700' : 'border-slate-200'}`}>
              {m}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label={th.settings.session} className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="mb-2">{th.settings.session}</div>
        <div className="grid grid-cols-4 gap-2">
          {SESSIONS.map(m => {
            const on = m === (profile.sessionMinutes ?? SESSION_MINUTES)
            return (
              <button key={m} aria-pressed={on} onClick={() => updateProfile({ sessionMinutes: m }).catch(saveFailed)}
                className={`h-11 rounded-xl border-2 font-semibold ${on ? 'border-shu-500 bg-shu-50 text-shu-700' : 'border-slate-200'}`}>{m}</button>
            )
          })}
        </div>
      </div>
      <label className="flex h-14 items-center justify-between rounded-2xl bg-white px-4 shadow-sm">
        <span>{th.settings.target}</span>
        <input type="date" min={addDays(dayKey(), 1)} value={profile.targetDate}
          onChange={e => { if (e.target.value > dayKey()) changePlan({ targetDate: e.target.value }).catch(saveFailed) }}
          className="rounded-lg border border-slate-300 px-2 py-1" />
      </label>
      <div className="flex h-14 items-center justify-between gap-2 rounded-2xl bg-white px-4 shadow-sm">
        <label htmlFor="exam-date">{th.settings.exam}</label>
        <span className="flex items-center gap-2">
          <input id="exam-date" type="date" min={dayKey()} value={profile.examDate ?? ''}
            onChange={e => updateProfile({ examDate: e.target.value || undefined }).catch(saveFailed)}
            className="rounded-lg border border-slate-300 px-2 py-1" />
          {profile.examDate && <button onClick={() => updateProfile({ examDate: undefined }).catch(saveFailed)} className="text-xs text-slate-500 underline">{th.settings.examNone}</button>}
        </span>
      </div>
      <button onClick={onSources} className="flex h-14 items-center justify-between rounded-2xl bg-white px-4 shadow-sm">
        <span>{th.settings.sources}</span><span aria-hidden="true" className="text-slate-400">›</span>
      </button>
      <button onClick={reset} className="mt-8 h-12 rounded-2xl border-2 border-rose-200 text-rose-600">{th.settings.reset}</button>
    </div>
  )
}
