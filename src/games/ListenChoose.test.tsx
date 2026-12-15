// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ListenChoose } from './ListenChoose'
import { speak } from '../audio/speak'
import type { ContentItem } from '../domain/types'
import type { ItemView } from './types'

vi.mock('../audio/speak', () => ({ speak: vi.fn() }))
afterEach(() => { cleanup(); vi.mocked(speak).mockClear() })

const cat: ContentItem = { id: 'v-1', type: 'vocab', world: 2, japanese: '猫', reading: 'ねこ', romaji: 'neko', meaning_en: 'cat', meaning_th: 'แมว', tags: [], jlpt_level: 5 }
const view: ItemView = { answer: i => i.meaning_th!, prompt: i => i.japanese, pool: () => [], showReading: () => false }
const pool = () => ['แมว', 'หมา', 'นก', 'ปลา']

describe('ListenChoose', () => {
  it('plays the word without showing it, and replays on demand', () => {
    render(<ListenChoose items={[cat]} view={view} listenPool={pool} listenAnswer={i => i.meaning_th!} onAnswer={vi.fn(async () => true)} onDone={() => {}} />)
    expect(speak).toHaveBeenCalledWith(expect.objectContaining({ japanese: 'ねこ' })) // the reading: 上 is うえ, not じょう
    expect(screen.queryByText('猫')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /ฟังอีกครั้ง/ }))
    expect(speak).toHaveBeenCalledTimes(2)
  })
  it('grades the pick; a wrong pick shows the word, its reading and the right answer', async () => {
    const onAnswer = vi.fn(async () => true)
    render(<ListenChoose items={[cat]} view={view} listenPool={pool} listenAnswer={i => i.meaning_th!} onAnswer={onAnswer} onDone={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'หมา' }))
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'v-1', game: 'listen', correct: false })))
    const panel = await screen.findByRole('status')
    expect(panel.textContent).toContain('猫')
    expect(panel.textContent).toContain('แมว')
  })
  it('a right pick moves on', async () => {
    const onDone = vi.fn()
    render(<ListenChoose items={[cat]} view={view} listenPool={pool} listenAnswer={i => i.meaning_th!} onAnswer={vi.fn(async () => true)} onDone={onDone} />)
    fireEvent.click(screen.getByRole('button', { name: 'แมว' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled(), { timeout: 2000 })
  })
})
