import { useEffect, useState } from 'react'
import { db, type Profile } from '../data/db'
import { allItems } from '../content'
import { calibrate } from '../domain/calibrate'
import { addDays, dayKey } from '../domain/dates'
import { accuracy, skillBudget, studyDays, type SkillBudget } from '../domain/stats'
import { th } from '../i18n/th'

interface Data { studied: number; budget: SkillBudget[]; days: { day: string; minutes: number }[]; acc: number | null }

const hours = (h: number) => `${h < 10 ? Math.round(h * 10) / 10 : Math.round(h)} ชม.`
const shortDay = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })

export function Stats({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const [data, setData] = useState<Data | null>(null)

  useEffect(() => {
    let alive = true
    void (async () => {
      const today = dayKey()
      const [cards, logs, days] = await Promise.all([db.cards.toArray(), db.logs.toArray(), db.days.toArray()])
      const introduced = new Set(cards.map(c => c.itemId))
      const worlds = calibrate(logs.filter(l => l.game !== 'placement'))
      const week = addDays(today, -6)
      if (!alive) return
      setData({
        studied: days.reduce((s, d) => s + (d.minutes ?? 0), 0) / 60,
        budget: skillBudget(allItems.filter(i => i.jlpt_level === (profile.level ?? 5)), id => introduced.has(id), today, profile.targetDate, worlds, (profile.level ?? 5) === 5),
        days: studyDays(days, today),
        acc: accuracy(logs.filter(l => l.day >= week && l.game !== 'learn' && l.game !== 'placement')),
      })
    })()
    return () => { alive = false }
  }, [profile.level, profile.targetDate])

  if (!data) return null
  const need = data.budget.reduce((s, b) => s + b.perDay, 0)
  const left = data.budget.reduce((s, b) => s + b.hoursLeft, 0)
  const top = Math.max(profile.minutesPerDay, ...data.days.map(d => d.minutes))
  return (
    <div className="flex flex-col gap-4">
      <button onClick={onBack} className="self-start text-slate-500">← {th.back}</button>
      <h1 className="text-2xl font-bold">{th.stats.title}</h1>

      <div className="grid grid-cols-2 gap-2">
        {[
          [th.stats.studied, hours(data.studied)],
          [th.stats.left, hours(left)],
          [th.stats.needPerDay, `${Math.ceil(need)} นาที`],
          [th.stats.accuracy, data.acc === null ? '–' : `${Math.round(data.acc * 100)}%`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white p-3 shadow-sm">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="text-xl font-bold">{value}</div>
          </div>
        ))}
      </div>
      {need > profile.minutesPerDay && <p className="text-sm text-amber-800">{th.stats.needMore(Math.ceil(need), profile.minutesPerDay)}</p>}

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-1 font-semibold">{th.stats.perSkill}</h2>
        <p className="mb-2 text-xs text-slate-500">{th.stats.perSkillNote}</p>
        <ul className="flex flex-col gap-2 text-sm">
          {data.budget.map(b => (
            <li key={b.world} className="flex items-baseline justify-between gap-2">
              <span>{b.name}{!b.inApp && <span className="ml-2 rounded bg-slate-100 px-1.5 text-xs text-slate-600">{th.stats.outside}</span>}</span>
              <span className="tabular-nums text-slate-700">{hours(b.hoursLeft)} · {Math.ceil(b.perDay)} นาที/วัน</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-2 font-semibold">{th.stats.lastDays}</h2>
        <div className="flex h-28 items-end gap-1 border-b border-slate-200">
          {data.days.map(d => (
            <div key={d.day} role="img" aria-label={`${shortDay(d.day)}: ${d.minutes} นาที`} title={`${shortDay(d.day)}: ${d.minutes} นาที`}
              className="flex h-full flex-1 items-end hover:bg-slate-50">
              <div className="w-full rounded-t bg-shu-500" style={{ height: `${(d.minutes / top) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-slate-500">
          <span>{shortDay(data.days[0].day)}</span><span>{th.stats.goal(profile.minutesPerDay)}</span><span>{th.stats.today}</span>
        </div>
      </section>
    </div>
  )
}
