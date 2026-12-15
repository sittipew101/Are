import { useEffect, useState } from 'react'
import { db, type DayRecord, type Profile } from '../data/db'
import { changePlan, currentUnlockedWorlds, nextDueAt, openTodayChest, sessionQuest } from '../data/repo'
import { allItems, levels } from '../content'
import { WORLDS } from '../domain/syllabus'
import { isMastered } from '../domain/srs'
import { addDays, dayKey, daysBetween } from '../domain/dates'
import { displayStreak, levelFromXp, xpForLevel } from '../domain/progress'
import type { Quest } from '../domain/planner'
import { th } from '../i18n/th'
import { saveFailed } from '../ui/toast'

interface Props { profile: Profile; onStart: (q: Quest) => void; onQuick: () => void; onSettings: () => void; onStats?: () => void }
interface WorldStat { introduced: number; mastered: number; total: number }

export function Home({ profile, onStart, onQuick, onSettings, onStats }: Props) {
  const [quest, setQuest] = useState<Quest | null>(null)
  const [day, setDay] = useState<DayRecord | undefined>()
  const [worlds, setWorlds] = useState<{ unlocked: number[]; stats: Map<number, WorldStat> } | null>(null)
  const [chestMsg, setChestMsg] = useState<string | null>(null)
  const [nextDue, setNextDue] = useState<Date>()
  const [today, setToday] = useState(dayKey())
  useEffect(() => {
    // A Home screen left open overnight must roll over to the new day.
    const refresh = () => setToday(dayKey())
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    const tick = setInterval(refresh, 60_000) // also a desktop tab that stays focused overnight
    return () => { window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); clearInterval(tick) }
  }, [])

  useEffect(() => {
    let alive = true
    void (async () => {
      // Load first, then set together: no frame where the quest shows without today's record.
      const [q, due, d] = [await sessionQuest(), await nextDueAt(), await db.days.get(today)]
      setDay(d); setNextDue(due); setQuest(q)
      const cards = await db.cards.toArray()
      const byId = new Map(cards.map(c => [c.itemId, c]))
      const stats = new Map<number, WorldStat>()
      for (const w of WORLDS) {
        const own = allItems.filter(i => i.world === w.world)
        stats.set(w.world, {
          total: own.length,
          introduced: own.filter(i => byId.has(i.id)).length,
          mastered: own.filter(i => byId.has(i.id) && isMastered(byId.get(i.id)!)).length,
        })
      }
      setWorlds({ unlocked: await currentUnlockedWorlds(), stats })
    })().catch(e => { if (alive) throw e }) // after unmount (e.g. a reset deleted the profile mid-load) the result is unwanted
    return () => { alive = false }
  }, [today, profile.targetDate, profile.minutesPerDay])

  const jlpt = profile.level ?? 5 // active JLPT level
  const maintenance = daysBetween(today, profile.targetDate) < 0 // past the ready date (live, not from the frozen plan)
  const level = levelFromXp(profile.xp)
  const lvlStart = xpForLevel(level)
  const lvlPct = ((profile.xp - lvlStart) / (xpForLevel(level + 1) - lvlStart)) * 100
  const todo = quest ? quest.reviews.length + quest.mistakes.length + quest.newItems.length : 0
  const f = quest?.feasibility

  const chest = async () => {
    const r = await openTodayChest().catch(saveFailed)
    if (r) setChestMsg(r.freeze ? th.home.chestFreeze : th.home.chestXp(r.xp))
    setDay(await db.days.get(today))
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3">
        <div className="flex-1">
          <div className="text-xs text-slate-500">{th.home.level} {level} · {profile.xp} XP</div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full bg-shu-500" style={{ width: `${lvlPct}%` }} />
          </div>
        </div>
        <div className="text-center" title={th.home.streak}>
          <div className="text-lg font-bold text-orange-500">🔥 {displayStreak(profile, today)}</div>
        </div>
        <div className="text-center" title={th.home.freezes}><div className="text-lg font-bold text-sky-500">❄️ {profile.freezes}</div></div>
        <div className="flex gap-3">
          {onStats && <button aria-label={th.stats.open} onClick={onStats} className="text-2xl">📊</button>}
          <button aria-label={th.home.settings} onClick={onSettings} className="text-2xl">⚙️</button>
        </div>
      </header>

      {maintenance ? (
        <section className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm">
          <div className="font-semibold text-emerald-800">🌿 {th.home.maintenanceTitle(jlpt)}</div>
          <p className="mt-1 text-emerald-900">{th.home.maintenanceBody}</p>
          {levels.includes(jlpt - 1) ? (
            <button onClick={() => changePlan({ level: jlpt - 1, targetDate: addDays(today, 180) }).catch(saveFailed)}
              className="mt-2 rounded-xl bg-emerald-600 px-3 py-2 font-semibold text-white">{th.home.startNext(jlpt - 1)}</button>
          ) : (
            <p className="mt-1 text-xs text-emerald-700">{th.home.nextComing(jlpt - 1)}</p>
          )}
        </section>
      ) : (
        <div className="text-xs text-slate-500">{th.home.daysLeft(Math.max(0, daysBetween(today, profile.targetDate)))}</div>
      )}

      {f && !f.ok && !maintenance && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm">
          <div className="font-semibold text-amber-800">⚠️ {th.home.infeasibleTitle}</div>
          <p className="mt-1 text-amber-900">{th.home.infeasibleBody(Math.ceil(f.requiredPerDay), profile.minutesPerDay)}</p>
          {f.suggestedDate && (
            <div className="mt-2 flex items-center justify-between gap-2">
              <span>{th.home.suggest(f.suggestedDate)}</span>
              <button onClick={() => changePlan({ targetDate: f.suggestedDate! }).catch(saveFailed)} className="rounded-xl bg-amber-500 px-3 py-2 font-semibold text-white">
                {th.home.useSuggested}
              </button>
            </div>
          )}
        </section>
      )}

      <section className="rounded-3xl bg-stone-900 p-5 text-white shadow-lg">
        <h2 className="text-lg font-bold">{th.home.todayQuest}</h2>
        {quest && (
          <>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Count n={quest.reviews.length} label={th.home.reviews} />
              <Count n={quest.mistakes.length} label={th.home.mistakes} />
              <Count n={quest.newItems.length} label={th.home.newItems} />
            </div>
            <div className="mt-3 text-sm opacity-90">{th.home.sessionLine((day?.sessions ?? 0) + 1, Math.round(day?.minutes ?? 0), profile.minutesPerDay)}</div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full bg-shu-500" style={{ width: `${Math.min(100, ((day?.minutes ?? 0) / profile.minutesPerDay) * 100)}%` }} />
            </div>
            {todo > 0 ? (
              <button onClick={() => onStart(quest)} className="mt-4 h-14 w-full rounded-2xl bg-shu-500 text-lg font-bold text-white active:scale-95">
                {day?.questDone ? th.home.extraSession : day?.sessions ? th.home.startSession : th.home.startQuest} · ~{Math.max(1, Math.round(quest.estMinutes))} {th.home.minutes}
              </button>
            ) : (
              <div className="mt-4 text-center font-semibold">
                {day?.questDone ? th.home.questDone : nextDue ? th.home.nothingNow(nextDue.toLocaleString('th-TH', dayKey(nextDue) === today ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : th.home.nothingToday}
              </div>
            )}
            {!!day?.sessions && !day.questDone && todo > 0 && <p className="mt-3 text-xs opacity-80">☕ {th.home.breakHint}</p>}
          </>
        )}
      </section>

      {day?.questDone && !day.chestOpened && (
        <button onClick={chest} className="h-14 rounded-2xl bg-amber-400 text-lg font-bold text-amber-950 shadow active:scale-95">🎁 {th.home.chest}</button>
      )}
      {chestMsg && <div className="rounded-2xl bg-amber-100 p-3 text-center font-semibold text-amber-900">{chestMsg}</div>}

      <button onClick={onQuick} disabled={!quest || quest.reviews.length + quest.mistakes.length === 0}
        className="h-12 rounded-2xl border-2 border-shu-200 bg-white font-semibold text-shu-700 active:scale-95 disabled:opacity-40">⚡ {th.home.quick}</button>

      <section>
        <h2 className="mb-2 font-semibold text-slate-600">{th.home.worlds}</h2>
        <div className="flex flex-col gap-2">
          {WORLDS.map(w => {
            const s = worlds?.stats.get(w.world)
            const unlocked = worlds?.unlocked.includes(w.world)
            return (
              <div key={w.world} className={`rounded-2xl bg-white p-4 shadow-sm ${unlocked ? '' : 'opacity-50'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{w.world}. {w.name}</span>
                  <span className="text-xs text-slate-500">{!s?.total ? th.home.comingSoon : unlocked ? '' : `🔒 ${th.home.locked}`}</span>
                </div>
                {!!s?.total && (
                  <>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full bg-emerald-400" style={{ width: `${(s.introduced / s.total) * 100}%` }} />
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {th.home.introduced} {s.introduced}/{s.total} · {th.home.mastered} {s.mastered}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function Count({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-xl bg-white/10 py-2">
      <div className="text-2xl font-bold">{n}</div>
      <div className="text-xs opacity-90">{label}</div>
    </div>
  )
}
