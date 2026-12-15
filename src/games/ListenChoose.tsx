import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { makeChoices } from '../domain/session'
import { speak } from '../audio/speak'
import { ChoiceGrid } from '../ui/ChoiceGrid'
import { th } from '../i18n/th'
import { Feedback } from './Feedback'
import type { ContentItem } from '../domain/types'
import type { GameProps } from './types'

interface Props extends GameProps { listenAnswer: (i: ContentItem) => string; listenPool: (i: ContentItem) => string[] }

// Listening (PEDAGOGY §9): hear the item, pick the kana or the meaning. Nothing is shown until you answer.
export function ListenChoose({ items, listenAnswer, listenPool, onAnswer, onDone }: Props) {
  const [i, setI] = useState(0)
  const [reveal, setReveal] = useState<{ answer: string; picked: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const shownAt = useRef(Date.now())
  const item = items[i]
  const answer = listenAnswer(item)
  const options = useMemo(() => makeChoices(answer, listenPool(item), Math.random), [answer, item, listenPool])
  // Speak the reading, not the spelling: TTS may read a lone 上 as じょう or 一日 as いちにち.
  const say = useCallback(() => speak({ ...item, japanese: item.reading }), [item])
  useEffect(() => { say(); shownAt.current = Date.now() }, [say])

  const next = () => { if (i + 1 >= items.length) onDone(); else { setReveal(null); setI(i + 1) } }
  const choose = async (o: string) => {
    if (busy || reveal) return
    setBusy(true)
    const ok = await onAnswer({ itemId: item.id, game: 'listen', correct: o === answer, ms: Date.now() - shownAt.current })
    setBusy(false)
    if (!ok) return
    setReveal({ answer, picked: o })
    if (o === answer) setTimeout(next, 500)
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h2 className="text-center font-semibold text-slate-600">{th.game.listenTitle}</h2>
      <button onClick={say} aria-label={th.game.listenAgain}
        className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-3xl bg-white text-6xl shadow-sm active:scale-95">
        🔊<span className="text-sm text-slate-500">{th.game.listenAgain}</span>
      </button>
      {reveal && reveal.picked !== reveal.answer
        ? <Feedback item={item} answer={answer} onNext={next} />
        : <ChoiceGrid options={options} onPick={choose} reveal={reveal} lang={item.type === 'kana' ? 'ja' : undefined} />}
    </div>
  )
}
