export interface Pair { itemId: string; prompt: string; answer: string }
export interface Tile { id: string; itemId: string; side: 'q' | 'a'; text: string; answer: string; matched: boolean }
export interface Board { tiles: Tile[]; selected: string | null; errored: string[]; done: boolean }
// hint: on a wrong pair, the tapped prompt and the answer tile it belongs with (shown as feedback).
export interface PickResult { board: Board; event?: { itemId: string; correct: boolean }; wrong?: boolean; hint?: { q: string; a: string; itemId: string } }

export function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function newBoard(pairs: Pair[], rand: () => number = Math.random): Board {
  const q = pairs.map((p, i): Tile => ({ id: `q${i}`, itemId: p.itemId, side: 'q', text: p.prompt, answer: p.answer, matched: false }))
  const a = pairs.map((p, i): Tile => ({ id: `a${i}`, itemId: p.itemId, side: 'a', text: p.answer, answer: p.answer, matched: false }))
  return { tiles: [...shuffle(q, rand), ...shuffle(a, rand)], selected: null, errored: [], done: false }
}

// Pairs match by answer text, so two prompts with the same romaji (あ/ア) are interchangeable.
// (A3) The last remaining pair is solvable by elimination: no event unless it was missed earlier.
export function pick(board: Board, tileId: string): PickResult {
  const t = board.tiles.find(x => x.id === tileId)
  if (!t || t.matched || board.done) return { board }
  const sel = board.tiles.find(x => x.id === board.selected)
  if (!sel || sel.id === t.id) return { board: { ...board, selected: sel ? null : t.id } }
  if (sel.side === t.side) return { board: { ...board, selected: t.id } }

  const q = sel.side === 'q' ? sel : t
  const a = sel.side === 'q' ? t : sel
  if (q.answer !== a.text) {
    const errored = board.errored.includes(q.itemId) ? board.errored : [...board.errored, q.itemId]
    const partner = board.tiles.find(x => x.side === 'a' && !x.matched && x.text === q.answer)!
    return { board: { ...board, selected: null, errored }, wrong: true, hint: { q: q.id, a: partner.id, itemId: q.itemId } }
  }
  const wasLast = board.tiles.filter(x => x.side === 'q' && !x.matched).length === 1
  const tiles = board.tiles.map(x => (x.id === q.id || x.id === a.id ? { ...x, matched: true } : x))
  const missed = board.errored.includes(q.itemId)
  const next = { ...board, tiles, selected: null, done: wasLast }
  return wasLast && !missed ? { board: next } : { board: next, event: { itemId: q.itemId, correct: !missed } }
}
