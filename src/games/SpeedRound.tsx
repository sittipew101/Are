import { useEffect, useMemo, useRef, useState } from 'react'
import { makeChoices } from '../domain/session'
import { ChoiceGrid } from '../ui/ChoiceGrid'
import { JpText } from '../ui/JpText'
import { th } from '../i18n/th'
import type { GameProps } from './types'

const SECONDS = 45

// Timed multiple choice. Items not reached before time runs out are simply not graded (stay due).
export function SpeedRound({ items, pool, onAnswer, onDone }: GameProps & { pool: string[] }) {
  const [i, setI] = useState(0)
  const [left, setLeft] = useState(SECONDS)
  const [reveal, setReveal] = useState<{ answer: string; picked: string } | null>(null)
  const shownAt = useRef(Date.now())
  const item = items[i]
  const options = useMemo(() => makeChoices(item.romaji, pool, Math.random), [item, pool])

  useEffect(() => {
    if (left <= 0) { onDone(); return }
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left, onDone])

  const [busy, setBusy] = useState(false)
  const choose = async (o: string) => {
    if (busy) return
    setBusy(true)
    const ok = await onAnswer({ itemId: item.id, game: 'speed', correct: o === item.romaji, ms: Date.now() - shownAt.current })
    setBusy(false)
    if (!ok) return
    setReveal({ answer: item.romaji, picked: o })
    setTimeout(() => {
      if (i + 1 >= items.length) return onDone()
      setReveal(null); setI(i + 1); shownAt.current = Date.now()
    }, o === item.romaji ? 350 : 1100)
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
        <span>{th.game.speedTitle}</span>
        <span className={left <= 10 ? 'text-rose-500' : ''}>⏱ {th.game.secondsLeft(left)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full bg-amber-400 transition-all" style={{ width: `${(left / SECONDS) * 100}%` }} />
      </div>
      <div className="flex min-h-56 items-center justify-center rounded-3xl bg-white shadow-sm">
        <JpText ja={item.japanese} className="text-8xl" />
      </div>
      <ChoiceGrid options={options} onPick={choose} reveal={reveal} />
    </div>
  )
}
