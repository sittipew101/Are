import { useEffect, useRef, useState } from 'react'
import { Rating, type Grade } from 'ts-fsrs'
import { JpText } from '../ui/JpText'
import { MeaningLine } from './MeaningLine'
import { ExampleLine } from './ExampleLine'
import { TeachInfo } from './TeachInfo'
import { speak } from '../audio/speak'
import { th } from '../i18n/th'
import type { GameProps } from './types'

const BUTTONS: [Grade, string, string][] = [
  [Rating.Again, th.game.again, 'bg-rose-500'],
  [Rating.Hard, th.game.hard, 'bg-amber-500'],
  [Rating.Good, th.game.good, 'bg-emerald-500'],
  [Rating.Easy, th.game.easy, 'bg-sky-500'],
]

// learn = first exposure: answer shown immediately.
// Long words get a smaller size so エレベーター fits a phone screen.
const sizeOf = (ja: string) => (ja.length <= 2 ? 'text-8xl' : ja.length <= 4 ? 'text-6xl' : 'text-4xl')

export function Flashcard({ items, view, onAnswer, onDone, learn }: GameProps & { learn?: boolean }) {
  const [i, setI] = useState(0)
  const [revealed, setRevealed] = useState(!!learn)
  const shownAt = useRef(Date.now())
  const item = items[i]

  useEffect(() => { shownAt.current = Date.now(); if (learn && item) speak(item) }, [i, learn, item])

  const reveal = (e?: React.MouseEvent) => { e?.stopPropagation(); if (!revealed) { setRevealed(true); speak(item) } }
  const [busy, setBusy] = useState(false)
  const rate = async (r: Grade) => {
    if (busy) return
    setBusy(true)
    const ok = await onAnswer({ itemId: item.id, game: learn ? 'learn' : 'flashcard', correct: r !== Rating.Again, ms: Date.now() - shownAt.current, explicitRating: r })
    setBusy(false)
    if (!ok) return
    if (i + 1 >= items.length) onDone()
    else { setRevealed(!!learn); setI(i + 1) } // reset in the same render so the next answer never flashes
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* A div, not a button: the revealed card holds its own buttons and forms (fix meaning, own mnemonic). */}
      <div onClick={reveal} className="flex min-h-72 flex-1 cursor-pointer flex-col items-center justify-center rounded-3xl bg-white p-6 shadow-sm">
        {learn && <span className="mb-2 rounded-full bg-shu-100 px-3 py-1 text-xs text-shu-700">{th.game.newBadge}</span>}
        <JpText ja={item.japanese} reading={item.reading} ruby={item.ruby} romaji={revealed ? item.romaji : undefined}
          forceRomaji forceFurigana={view.showReading(item)} className={sizeOf(item.japanese)} />
        {revealed ? <MeaningLine item={item} /> : <button onClick={reveal} className="mt-6 text-sm text-slate-400">{th.game.tapToReveal}</button>}
        {revealed && <TeachInfo item={item} />}
        {revealed && item.examples?.[0] && <ExampleLine example={item.examples[0]} />}
      </div>
      {revealed && (
        <div className="flex items-center gap-2">
          <button aria-label={th.game.listen} onClick={() => speak(item)} className="h-14 w-14 shrink-0 rounded-2xl bg-white text-2xl shadow-sm">🔊</button>
          {learn ? (
            <button onClick={() => rate(Rating.Good)} className="h-14 flex-1 rounded-2xl bg-shu-600 text-lg font-semibold text-white">{th.game.gotIt}</button>
          ) : (
            <div className="grid flex-1 grid-cols-4 gap-2">
              {BUTTONS.map(([r, label, color]) => (
                <button key={r} onClick={() => rate(r)} className={`h-14 rounded-2xl font-semibold text-white ${color}`}>{label}</button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="text-center text-xs text-slate-400">{i + 1} / {items.length}</div>
    </div>
  )
}
