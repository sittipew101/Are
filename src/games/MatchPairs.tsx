import { useMemo, useState } from 'react'
import { newBoard, pick } from '../domain/match'
import { th } from '../i18n/th'
import type { GameProps } from './types'

export function MatchPairs({ items, onAnswer, onDone }: GameProps) {
  const [board, setBoard] = useState(() => newBoard(items.map(i => ({ itemId: i.id, prompt: i.japanese, answer: i.romaji }))))
  const [shake, setShake] = useState<string | null>(null)
  const cols = useMemo(() => (['q', 'a'] as const).map(side => board.tiles.filter(t => t.side === side)), [board])

  const tap = (id: string) => {
    const r = pick(board, id)
    setBoard(r.board)
    if (r.wrong) { setShake(id); setTimeout(() => setShake(null), 500) }
    // Match pairs grade at most Good (A3): ms 0 → implicit Good.
    if (r.event) onAnswer({ itemId: r.event.itemId, game: 'match', correct: r.event.correct, ms: 0 })
    if (r.board.done) setTimeout(onDone, 400)
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h2 className="text-center font-semibold text-slate-600">{th.game.matchTitle}</h2>
      <div className="grid grid-cols-2 gap-3">
        {cols.map((tiles, c) => (
          <div key={c} className="flex flex-col gap-3">
            {tiles.map(t => (
              <button key={t.id} disabled={t.matched} onClick={() => tap(t.id)}
                className={`h-16 rounded-2xl border-2 text-2xl font-semibold transition active:scale-95
                  ${t.side === 'q' ? 'font-jp text-3xl' : ''}
                  ${t.matched ? 'border-transparent bg-emerald-100 text-emerald-400' : board.selected === t.id ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-white'}
                  ${shake === t.id ? 'shake border-rose-400' : ''}`}>
                {t.text}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
