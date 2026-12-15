import { useMemo, useState } from 'react'
import { newBoard, pick } from '../domain/match'
import { th } from '../i18n/th'
import { itemById } from '../content'
import { speak } from '../audio/speak'
import type { GameProps } from './types'

export function MatchPairs({ items, view, onAnswer, onDone }: GameProps) {
  const [board, setBoard] = useState(() => newBoard(items.map(i => ({ itemId: i.id, prompt: view.prompt(i), answer: view.answer(i) }))))
  const [shake, setShake] = useState<string | null>(null)
  const [hint, setHint] = useState<{ q: string; a: string } | null>(null)
  const cols = useMemo(() => (['q', 'a'] as const).map(side => board.tiles.filter(t => t.side === side)), [board])

  const [busy, setBusy] = useState(false)
  const tap = async (id: string) => {
    if (busy) return
    const r = pick(board, id)
    if (r.wrong) { setShake(id); setTimeout(() => setShake(null), 500) }
    if (r.hint) {
      setHint(r.hint); setTimeout(() => setHint(null), 1500)
      const item = itemById.get(r.hint.itemId)
      if (item) speak(item)
    }
    if (r.event) {
      // Match pairs grade at most Good (A3): ms 0 → implicit Good. Keep the old board if the save failed.
      setBusy(true)
      const ok = await onAnswer({ itemId: r.event.itemId, game: 'match', correct: r.event.correct, ms: 0 })
      setBusy(false)
      if (!ok) return
    }
    setBoard(r.board)
    if (r.board.done) setTimeout(onDone, 400)
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h2 className="text-center font-semibold text-slate-600">{th.game.matchTitle}</h2>
      <div className="grid grid-cols-2 gap-3">
        {cols.map((tiles, c) => (
          <div key={c} className="flex flex-col gap-3">
            {tiles.map(t => (
              <button key={t.id} lang={t.side === 'q' ? 'ja' : undefined} disabled={t.matched} onClick={() => tap(t.id)}
                data-hint={hint && (hint.q === t.id || hint.a === t.id) ? 'true' : undefined}
                className={`min-h-16 rounded-2xl border-2 px-2 font-semibold leading-snug transition active:scale-95
                  ${t.side === 'q' ? `font-jp ${t.text.length <= 2 ? 'text-3xl' : 'text-xl'}` : t.text.length <= 4 ? 'text-2xl' : 'text-base'}
                  ${t.matched ? 'border-transparent bg-emerald-100 text-emerald-400' : board.selected === t.id ? 'border-shu-500 bg-shu-50' : 'border-slate-200 bg-white'}
                  ${shake === t.id ? 'shake border-rose-400' : ''}
                  ${hint && (hint.q === t.id || hint.a === t.id) ? 'border-dashed border-emerald-500 bg-emerald-50' : ''}`}>
                {t.text}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
