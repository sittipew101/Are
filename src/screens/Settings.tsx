import type { Profile } from '../data/db'
import { db } from '../data/db'
import { changePlan, updateProfile } from '../data/repo'
import { addDays, dayKey } from '../domain/dates'
import { th } from '../i18n/th'

export function Settings({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const toggle = (k: 'furigana' | 'romaji') => updateProfile({ settings: { ...profile.settings, [k]: !profile.settings[k] } })
  const reset = async () => {
    if (!confirm(th.settings.resetConfirm)) return
    await Promise.all(db.tables.map(t => t.clear()))
  }
  return (
    <div className="flex flex-col gap-4">
      <button onClick={onBack} className="self-start text-slate-500">← {th.back}</button>
      <h1 className="text-2xl font-bold">{th.settings.title}</h1>
      {(['furigana', 'romaji'] as const).map(k => (
        <label key={k} className="flex h-14 items-center justify-between rounded-2xl bg-white px-4 shadow-sm">
          <span>{th.settings[k]}</span>
          <input type="checkbox" className="h-6 w-6 accent-indigo-600" checked={profile.settings[k]} onChange={() => toggle(k)} />
        </label>
      ))}
      <label className="flex h-14 items-center justify-between rounded-2xl bg-white px-4 shadow-sm">
        <span>{th.settings.minutes}</span>
        <input type="number" min={5} max={240} value={profile.minutesPerDay}
          onChange={e => { const v = Number(e.target.value); if (v >= 5 && v <= 240) void changePlan({ minutesPerDay: v }) }}
          className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-right" />
      </label>
      <label className="flex h-14 items-center justify-between rounded-2xl bg-white px-4 shadow-sm">
        <span>{th.settings.target}</span>
        <input type="date" min={addDays(dayKey(), 1)} value={profile.targetDate}
          onChange={e => { if (e.target.value > dayKey()) void changePlan({ targetDate: e.target.value }) }}
          className="rounded-lg border border-slate-300 px-2 py-1" />
      </label>
      <button onClick={reset} className="mt-8 h-12 rounded-2xl border-2 border-rose-200 text-rose-600">{th.settings.reset}</button>
    </div>
  )
}
