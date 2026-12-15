import { describe, it, expect } from 'vitest'
import { newBoard, pick, type Board } from './match'

const pairs = [
  { itemId: 'h-a', prompt: 'あ', answer: 'a' },
  { itemId: 'k-a', prompt: 'ア', answer: 'a' },
  { itemId: 'h-ka', prompt: 'か', answer: 'ka' },
]
const noShuffle = () => 0.999
const tile = (b: Board, side: 'q' | 'a', text: string, n = 0) => b.tiles.filter(t => t.side === side && t.text === text)[n].id

describe('match pairs (A3)', () => {
  it('a clean match emits a correct event for the prompt item', () => {
    let b = newBoard(pairs, noShuffle)
    b = pick(b, tile(b, 'q', 'か')).board
    const r = pick(b, tile(b, 'a', 'ka'))
    expect(r.event).toEqual({ itemId: 'h-ka', correct: true })
  })
  it('a wrong attempt marks the prompt item, emitted as wrong when solved', () => {
    let b = newBoard(pairs, noShuffle)
    b = pick(b, tile(b, 'q', 'か')).board
    const w = pick(b, tile(b, 'a', 'a'))
    expect(w.wrong).toBe(true)
    expect(w.event).toBeUndefined()
    b = pick(w.board, tile(w.board, 'q', 'か')).board
    expect(pick(b, tile(b, 'a', 'ka')).event).toEqual({ itemId: 'h-ka', correct: false })
  })
  it('tiles with the same answer text are interchangeable', () => {
    let b = newBoard(pairs, noShuffle)
    b = pick(b, tile(b, 'q', 'ア')).board
    expect(pick(b, tile(b, 'a', 'a', 0)).event).toEqual({ itemId: 'k-a', correct: true })
  })
  it('the last remaining pair emits no event when clean', () => {
    let b = newBoard(pairs, noShuffle)
    for (const [q, a] of [['あ', 'a'], ['ア', 'a']] as const) { b = pick(b, tile(b, 'q', q)).board; b = pick(b, b.tiles.find(t => t.side === 'a' && t.text === a && !t.matched)!.id).board }
    b = pick(b, tile(b, 'q', 'か')).board
    const r = pick(b, tile(b, 'a', 'ka'))
    expect(r.event).toBeUndefined()
    expect(r.board.done).toBe(true)
  })
  it('the last pair still reports an earlier mistake', () => {
    let b = newBoard(pairs, noShuffle)
    b = pick(b, tile(b, 'q', 'か')).board
    b = pick(b, tile(b, 'a', 'a')).board // wrong
    for (const q of ['あ', 'ア']) { b = pick(b, tile(b, 'q', q)).board; b = pick(b, b.tiles.find(t => t.side === 'a' && t.text === 'a' && !t.matched)!.id).board }
    b = pick(b, tile(b, 'q', 'か')).board
    expect(pick(b, tile(b, 'a', 'ka')).event).toEqual({ itemId: 'h-ka', correct: false })
  })
  it('picking two prompts switches the selection instead of counting wrong', () => {
    let b = newBoard(pairs, noShuffle)
    b = pick(b, tile(b, 'q', 'か')).board
    const r = pick(b, tile(b, 'q', 'あ'))
    expect(r.wrong).toBeFalsy()
    expect(r.board.selected).toBe(tile(b, 'q', 'あ'))
  })
})

describe('pick: a wrong pair shows the right partner (PEDAGOGY §6)', () => {
  it('returns the tapped prompt and the tile it should have been matched with', () => {
    const b = newBoard([{ itemId: 'a', prompt: 'あ', answer: 'a' }, { itemId: 'i', prompt: 'い', answer: 'i' }, { itemId: 'u', prompt: 'う', answer: 'u' }], () => 0.5)
    const q = b.tiles.find(t => t.text === 'あ')!, wrongA = b.tiles.find(t => t.text === 'i')!, rightA = b.tiles.find(t => t.text === 'a')!
    const r = pick(pick(b, q.id).board, wrongA.id)
    expect(r.wrong).toBe(true)
    expect(r.hint).toEqual({ q: q.id, a: rightA.id, itemId: 'a' })
  })
})
