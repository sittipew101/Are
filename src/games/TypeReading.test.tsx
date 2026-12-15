// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TypeReading } from './TypeReading'
import type { ContentItem } from '../domain/types'
import type { ItemView } from './types'

afterEach(cleanup)

const fri: ContentItem = { id: 'v-fri', type: 'vocab', world: 2, japanese: '金曜日', reading: 'きんようび', romaji: 'kin\'youbi', meaning_en: 'Friday', meaning_th: 'วันศุกร์', ruby: [['金曜日', 'きんようび']], tags: [], jlpt_level: 5 }
const stamp: ContentItem = { id: 'v-stamp', type: 'vocab', world: 2, japanese: '切手', reading: 'きって', romaji: 'kitte', meaning_en: 'stamp', meaning_th: 'แสตมป์', tags: [], jlpt_level: 5 }
const view: ItemView = { answer: i => i.meaning_th!, prompt: i => i.japanese, pool: () => [], showReading: () => false }
const type = (text: string) => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: text } })
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' })
}

describe('TypeReading', () => {
  it('shows the word without its reading, with the meaning as a cue, and a live kana preview', () => {
    render(<TypeReading items={[stamp]} view={view} onAnswer={vi.fn(async () => true)} onDone={() => {}} />)
    expect(screen.getByText('切手')).toBeTruthy()
    expect(screen.queryByText('きって')).toBeNull()
    expect(screen.getByText('แสตมป์')).toBeTruthy()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'kit' } })
    expect(screen.getByText('きt')).toBeTruthy()
  })
  it('grades a right answer as correct and moves on', async () => {
    const onAnswer = vi.fn(async () => true), onDone = vi.fn()
    render(<TypeReading items={[stamp]} view={view} onAnswer={onAnswer} onDone={onDone} />)
    type('kitte')
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'v-stamp', game: 'type', correct: true })))
    await waitFor(() => expect(onDone).toHaveBeenCalled(), { timeout: 2000 })
  })
  it("accepts kinyoubi but explains n' / nn", async () => {
    const onAnswer = vi.fn(async () => true)
    render(<TypeReading items={[fri]} view={view} onAnswer={onAnswer} onDone={() => {}} />)
    type('kinyoubi')
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ correct: true })))
    expect(await screen.findByText(/n'/)).toBeTruthy()
  })
  it('a wrong answer shows the feedback panel with the reading', async () => {
    const onAnswer = vi.fn(async () => true)
    render(<TypeReading items={[stamp]} view={view} onAnswer={onAnswer} onDone={() => {}} />)
    type('kite')
    expect((await screen.findByRole('status')).textContent).toContain('きって')
    expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ correct: false }))
  })
  it('keeps the keyboard up: the input has focus again for the next word', async () => {
    render(<TypeReading items={[stamp, fri]} view={view} onAnswer={vi.fn(async () => true)} onDone={() => {}} />)
    type('kitte')
    await waitFor(() => expect(screen.getByText('金曜日')).toBeTruthy(), { timeout: 2000 })
    expect(document.activeElement).toBe(screen.getByRole('textbox'))
  })
  it('Safari: the Enter that confirms an IME conversion (keyCode 229) does not submit', () => {
    const onAnswer = vi.fn(async () => true)
    render(<TypeReading items={[stamp]} view={view} onAnswer={onAnswer} onDone={() => {}} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'きって' } })
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', keyCode: 229 })
    expect(onAnswer).not.toHaveBeenCalled()
  })
  it('Enter while the IME is composing does not submit', () => {
    const onAnswer = vi.fn(async () => true)
    render(<TypeReading items={[stamp]} view={view} onAnswer={onAnswer} onDone={() => {}} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'きって' } })
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', isComposing: true })
    expect(onAnswer).not.toHaveBeenCalled()
  })
})
