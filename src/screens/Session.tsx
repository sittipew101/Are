import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { allItems, homographs, itemById } from '../content'
import { db } from '../data/db'
import { answerOf, isHomograph, listenAnswer, listenPool, poolFor, promptOf } from '../domain/prompt'
import { buildRounds } from '../domain/session'
import { createAnswerHandler } from './answerHandler'
import { saveFailed, showToast } from '../ui/toast'
import type { Quest } from '../domain/planner'
import { finishSession, recordAnswer } from '../data/repo'
import { dayKey } from '../domain/dates'
import { Flashcard } from '../games/Flashcard'
import { MatchPairs } from '../games/MatchPairs'
import { SpeedRound } from '../games/SpeedRound'
import { TypeReading } from '../games/TypeReading'
import { ListenChoose } from '../games/ListenChoose'
import { hasJapaneseVoice } from '../audio/speak'
import type { Answer, ItemView } from '../games/types'
import type { ContentItem } from '../domain/types'
import { th } from '../i18n/th'

interface Props { quest: Quest; onExit: () => void }


export function Session({ quest, onExit }: Props) {
  // Decided once before the first round, so the rounds never change mid-session.
  const [canListen, setCanListen] = useState<boolean>()
  useEffect(() => { void hasJapaneseVoice().then(setCanListen) }, [])
  const rounds = useMemo(() => buildRounds(quest, quest.difficulty, id => itemById.get(id)?.japanese ?? id, !!canListen), [quest, canListen])
  const [round, setRound] = useState(0)
  const [combo, setCombo] = useState(0)
  const questDay = useRef(dayKey()) // the session's day, even if it crosses midnight
  const startedAt = useRef(Date.now())
  const handler = useRef<ReturnType<typeof createAnswerHandler>>(null)
  handler.current ??= createAnswerHandler(a => recordAnswer(a, new Date(), questDay.current), new Set(quest.newItems))
  const stats = handler.current.stats
  const finished = useRef(false)
  // Your meaning fixes are the answers in match/speed games; load them before the first round.
  // Loaded once per session so a fix saved mid-round can't reshuffle a game; a failed read just means no fixes.
  const [fixRows, setFixRows] = useState<{ itemId: string; meaning_th: string }[]>()
  useEffect(() => { db.meaningFixes.toArray().then(setFixRows, () => setFixRows([])) }, [])
  const view = useMemo<ItemView | null>(() => {
    if (!fixRows) return null
    const fixes = new Map(fixRows.map(f => [f.itemId, f.meaning_th]))
    const pools = new Map<string, string[]>()
    return {
      answer: i => answerOf(i, fixes),
      prompt: i => promptOf(i, homographs),
      // Keyed by type and kana group: poolFor depends on both.
      pool: i => { const k = `${i.type}/${i.tags[0]}/${i.tags[1]}`; return pools.get(k) ?? pools.set(k, poolFor(allItems, i, fixes)).get(k)! },
      showReading: i => isHomograph(i, homographs),
    }
  }, [fixRows])
  const listen = useMemo(() => {
    const fixes = new Map((fixRows ?? []).map(f => [f.itemId, f.meaning_th]))
    return { answer: (i: ContentItem) => listenAnswer(i, fixes), pool: (i: ContentItem) => listenPool(allItems, i, fixes) }
  }, [fixRows])

  // Quest completion is decided from saved answers (repo), not from reaching the end of the rounds.
  const finish = useCallback(() => {
    if (finished.current || stats.answers === 0) return // nothing answered yet: nothing to save, and a later finish still counts
    finished.current = true
    finishSession(questDay.current, (Date.now() - startedAt.current) / 60000).catch(saveFailed)
  }, [stats])

  const onAnswer = useCallback(async (a: Answer) => {
    const ok = await handler.current!.handle(a)
    if (!ok) showToast(th.errors.saveFailed)
    else setCombo(handler.current!.stats.combo)
    return ok
  }, [])

  // Closing or swiping the app away still counts the session's minutes.
  useEffect(() => { window.addEventListener('pagehide', finish); return () => window.removeEventListener('pagehide', finish) }, [finish])
  // Leaving by the phone's back button unmounts the session: it still counts.
  const finishRef = useRef(finish)
  finishRef.current = finish
  useEffect(() => () => finishRef.current(), [])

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

  if (!view || canListen === undefined) return null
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
      {current.game === 'flashcard' && <Flashcard key={key} items={items} view={view} learn={current.learn} onAnswer={onAnswer} onDone={onDone} />}
      {current.game === 'match' && <MatchPairs key={key} items={items} view={view} onAnswer={onAnswer} onDone={onDone} />}
      {current.game === 'listen' && <ListenChoose key={key} items={items} view={view} listenAnswer={listen.answer} listenPool={listen.pool} onAnswer={onAnswer} onDone={onDone} />}
      {current.game === 'type' && <TypeReading key={key} items={items} view={view} onAnswer={onAnswer} onDone={onDone} />}
      {current.game === 'speed' && <SpeedRound key={key} items={items} view={view} timed={!current.check} onAnswer={onAnswer} onDone={onDone} />}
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
