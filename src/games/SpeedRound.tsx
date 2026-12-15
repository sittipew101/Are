import { useEffect, useMemo, useRef, useState } from 'react'
import { makeChoices } from '../domain/session'
import { ChoiceGrid } from '../ui/ChoiceGrid'
import { JpText } from '../ui/JpText'
import { th } from '../i18n/th'
import { Feedback } from './Feedback'
import type { GameProps } from './types'

const SECONDS = 45

// Timed multiple choice. Items not reached before time runs out are simply not graded (stay due).
// timed = false for the check round: every new item must get its second retrieval.
export function SpeedRound({ items, view, onAnswer, onDone, timed = true }: GameProps & { timed?: boolean }) {
  const [i, setI] = useState(0)
  const [left, setLeft] = useState(SECONDS)
  const [reveal, setReveal] = useState<{ answer: string; picked: string } | null>(null)
  const wrong = !!reveal && reveal.picked !== reveal.answer // feedback is open: the clock stops
  const shownAt = useRef(Date.now())
  const item = items[i]
  const answer = view.answer(item)
  const options = useMemo(() => makeChoices(answer, view.pool(item), Math.random), [answer, item, view])

  useEffect(() => {
    if (!timed || wrong) return
    if (left <= 0) { onDone(); return }
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left, onDone, timed, wrong])

  const [busy, setBusy] = useState(false)
  const choose = async (o: string) => {
    if (busy) return
    setBusy(true)
    const ok = await onAnswer({ itemId: item.id, game: 'speed', correct: o === answer, ms: Date.now() - shownAt.current })
    setBusy(false)
    if (!ok) return
    setReveal({ answer, picked: o })
    if (o === answer) setTimeout(next, 350)
  }
  const next = () => {
    if (i + 1 >= items.length) return onDone()
    setReveal(null); setI(i + 1); shownAt.current = Date.now()
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
        <span>{timed ? th.game.speedTitle : th.game.checkTitle}</span>
        {timed && <span className={left <= 10 ? 'text-rose-500' : ''}>⏱ {th.game.secondsLeft(left)}</span>}
      </div>
      {timed && (
        <div className="h-2 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full bg-amber-400 transition-all" style={{ width: `${(left / SECONDS) * 100}%` }} />
        </div>
      )}
      <div className="flex min-h-56 items-center justify-center rounded-3xl bg-white shadow-sm">
        <JpText ja={item.japanese} reading={item.reading} ruby={item.ruby} forceFurigana={view.showReading(item)}
          className={item.japanese.length <= 2 ? 'text-8xl' : item.japanese.length <= 4 ? 'text-6xl' : 'text-4xl'} />
      </div>
      {wrong ? <Feedback item={item} answer={answer} onNext={next} /> : <ChoiceGrid options={options} onPick={choose} reveal={reveal} />}
    </div>
  )
}
