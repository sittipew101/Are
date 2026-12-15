import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { allItems, itemById } from '../content'
import { buildRounds } from '../domain/session'
import { createAnswerHandler } from './answerHandler'
import { saveFailed, showToast } from '../ui/toast'
import type { Quest } from '../domain/planner'
import { finishSession, recordAnswer } from '../data/repo'
import { dayKey } from '../domain/dates'
import { Flashcard } from '../games/Flashcard'
import { MatchPairs } from '../games/MatchPairs'
import { SpeedRound } from '../games/SpeedRound'
import type { Answer } from '../games/types'
import { th } from '../i18n/th'

interface Props { quest: Quest; onExit: () => void }

const romajiPool = allItems.filter(i => i.type === 'kana').map(i => i.romaji)

export function Session({ quest, onExit }: Props) {
  const rounds = useMemo(() => buildRounds(quest, quest.difficulty), [quest])
  const [round, setRound] = useState(0)
  const [combo, setCombo] = useState(0)
  const questDay = useRef(dayKey()) // the session's day, even if it crosses midnight
  const handler = useRef<ReturnType<typeof createAnswerHandler>>(null)
  handler.current ??= createAnswerHandler(a => recordAnswer(a, new Date(), questDay.current))
  const stats = handler.current.stats
  const finished = useRef(false)

  // Quest completion is decided from saved answers (repo), not from reaching the end of the rounds.
  const finish = useCallback(() => {
    if (finished.current) return
    finished.current = true
    if (stats.answers > 0) finishSession(questDay.current).catch(saveFailed)
  }, [stats])

  const onAnswer = useCallback(async (a: Answer) => {
    const ok = await handler.current!.handle(a)
    if (!ok) showToast(th.errors.saveFailed)
    else setCombo(handler.current!.stats.combo)
    return ok
  }, [])

  // Idempotent per round: a game may call onDone twice (e.g. timer + last answer).
  const next = useCallback((from: number) => setRound(r => (r === from ? r + 1 : r)), [])
  const current = rounds[round]
  const onDone = useCallback(() => next(round), [next, round])
  useEffect(() => { if (!current) finish() }, [current, finish])

  if (!current) {
    const s = stats
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <div className="text-6xl">🎉</div>
        <h1 className="text-2xl font-bold">{th.results.title}</h1>
        <div className="grid w-full grid-cols-3 gap-3">
          <Stat label={th.results.xp} value={`+${s.xp}`} />
          <Stat label={th.results.accuracy} value={s.answers ? `${Math.round((s.correct / s.answers) * 100)}%` : '–'} />
          <Stat label={th.results.maxCombo} value={String(s.maxCombo)} />
        </div>
        <button onClick={onExit} className="h-14 w-full rounded-2xl bg-shu-600 text-lg font-semibold text-white">{th.results.home}</button>
      </div>
    )
  }

  const items = current.itemIds.map(id => itemById.get(id)!).filter(Boolean)
  const key = `${round}-${current.game}`
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center gap-3">
        <button onClick={() => { finish(); onExit() }} className="text-sm text-slate-500">✕ {th.game.exit}</button>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full bg-shu-500 transition-all" style={{ width: `${(round / rounds.length) * 100}%` }} />
        </div>
        <span className={`w-20 text-right text-sm font-semibold ${combo >= 5 ? 'text-amber-500' : 'text-slate-400'}`}>
          {combo >= 2 ? th.game.combo(combo) : ''}
        </span>
      </div>
      {current.game === 'flashcard' && <Flashcard key={key} items={items} learn={current.learn} onAnswer={onAnswer} onDone={onDone} />}
      {current.game === 'match' && <MatchPairs key={key} items={items} onAnswer={onAnswer} onDone={onDone} />}
      {current.game === 'speed' && <SpeedRound key={key} items={items} pool={romajiPool} onAnswer={onAnswer} onDone={onDone} />}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm">
      <div className="text-2xl font-bold text-shu-600">{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  )
}
