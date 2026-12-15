// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Flashcard } from './Flashcard'
import { MatchPairs } from './MatchPairs'
import { SpeedRound } from './SpeedRound'
import { SettingsContext } from '../ui/settings'
import { DEFAULT_SETTINGS } from '../data/repo'
import type { ContentItem } from '../domain/types'
import type { ItemView } from './types'

afterEach(cleanup)

const item = (o: Partial<ContentItem>): ContentItem =>
  ({ id: 'x', type: 'vocab', world: 2, japanese: '', reading: '', romaji: '', meaning_en: '', tags: [], jlpt_level: 5, ...o })
const cat = item({
  id: 'v-1', japanese: '猫', reading: 'ねこ', romaji: 'neko', meaning_th: 'แมว', ruby: [['猫', 'ねこ']],
  examples: [{ ja: '猫がいる。', ruby: [['猫', 'ねこ'], ['がいる。']], en: 'There is a cat.', source: 'tatoeba:123' }],
})
const dog = item({ id: 'v-2', japanese: '犬', reading: 'いぬ', romaji: 'inu', meaning_th: 'หมา' })
const bird = item({ id: 'v-3', japanese: '鳥', reading: 'とり', romaji: 'tori', meaning_th: 'นก' })
const day1 = item({ id: 'v-4', japanese: '一日', reading: 'ついたち', meaning_th: 'วันที่ 1', ruby: [['一日', 'ついたち']] })

const view = (o: Partial<ItemView> = {}): ItemView => ({
  answer: i => i.meaning_th ?? i.meaning_en, prompt: i => i.japanese, pool: () => ['แมว', 'หมา', 'นก', 'ปลา'], showReading: () => false, ...o,
})
const ok = () => vi.fn(async () => true)
const noFurigana = (ui: React.ReactNode) => render(<SettingsContext.Provider value={{ ...DEFAULT_SETTINGS, furigana: false, romaji: false }}>{ui}</SettingsContext.Provider>)

describe('Flashcard with words', () => {
  it('reveals the Thai meaning and the example with its English line and Tatoeba link', async () => {
    render(<Flashcard items={[cat]} view={view()} onAnswer={ok()} onDone={() => {}} />)
    fireEvent.click(screen.getByText('猫'))
    expect(await screen.findByText('แมว')).toBeTruthy()
    expect(screen.getByText('There is a cat.')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Tatoeba/ }).getAttribute('href')).toBe('https://tatoeba.org/sentences/123')
  })
  it('shows the reading of a homograph even with furigana off', () => {
    noFurigana(<Flashcard items={[day1]} view={view({ showReading: () => true })} onAnswer={ok()} onDone={() => {}} />)
    expect(screen.getByText('ついたち')).toBeTruthy()
  })
  it('hides furigana when the setting is off and the word is not a homograph', () => {
    noFurigana(<Flashcard items={[cat]} view={view()} onAnswer={ok()} onDone={() => {}} />)
    expect(screen.queryByText('ねこ')).toBeNull()
  })
})

describe('MatchPairs with words', () => {
  it('matches a word with its Thai meaning', async () => {
    const onAnswer = ok()
    render(<MatchPairs items={[cat, dog, bird]} view={view()} onAnswer={onAnswer} onDone={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '猫' }))
    fireEvent.click(screen.getByRole('button', { name: 'แมว' }))
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'v-1', game: 'match', correct: true })))
  })
  it('uses the prompt from the view (homograph with reading)', () => {
    render(<MatchPairs items={[day1, dog, bird]} view={view({ prompt: i => (i.id === 'v-4' ? '一日（ついたち）' : i.japanese) })} onAnswer={ok()} onDone={() => {}} />)
    expect(screen.getByRole('button', { name: '一日（ついたち）' })).toBeTruthy()
  })
})

describe('SpeedRound with words', () => {
  it('offers meanings from the pool and grades the pick', async () => {
    const onAnswer = ok()
    render(<SpeedRound items={[cat, dog]} view={view()} onAnswer={onAnswer} onDone={() => {}} />)
    for (const m of ['แมว', 'หมา']) expect(screen.getByRole('button', { name: m })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'หมา' }))
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'v-1', game: 'speed', correct: false })))
  })
})

describe('SpeedRound as the check round', () => {
  it('has no timer when untimed', () => {
    render(<SpeedRound items={[cat]} view={view()} timed={false} onAnswer={ok()} onDone={() => {}} />)
    expect(screen.queryByText(/⏱/)).toBeNull()
  })
})
