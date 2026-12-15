// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TeachInfo } from './TeachInfo'
import { db } from '../data/db'
import { itemById } from '../content'

afterEach(cleanup)
beforeEach(() => db.mnemonics.clear())

describe('TeachInfo', () => {
  it('shows the Thai mnemonic draft for a kana, flagged unverified, and its look-alike', async () => {
    render(<TeachInfo item={itemById.get('h-sa')!} />)
    expect(await screen.findByText(/ชิงช้า/)).toBeTruthy()
    expect(screen.getByText(/ยังไม่ตรวจ/)).toBeTruthy()
    expect(screen.getByText(/ระวังสับสนกับ/).textContent).toContain('き')
  })
  it('lets you replace the mnemonic with your own; yours wins and is not flagged', async () => {
    render(<TeachInfo item={itemById.get('h-sa')!} />)
    fireEvent.click(await screen.findByRole('button', { name: /วิธีจำของฉัน/ }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'ซะ ซะ' } })
    fireEvent.click(screen.getByRole('button', { name: 'บันทึก' }))
    expect(await screen.findByText('ซะ ซะ')).toBeTruthy()
    expect(screen.queryByText(/ยังไม่ตรวจ/)).toBeNull()
    expect((await db.mnemonics.get('h-sa'))?.text).toBe('ซะ ซะ')
  })
  it('shows on/kun readings and words written with a kanji', () => {
    render(<TeachInfo item={itemById.get('kj-日')!} />)
    expect(screen.getByText(/ニチ/)).toBeTruthy()
    expect(screen.getByText(/ひ/)).toBeTruthy()
    expect(screen.getByText('今日')).toBeTruthy()
  })
  it('shows nothing extra for a plain word', () => {
    const { container } = render(<TeachInfo item={itemById.get('v-1579110')!} />)
    expect(container.textContent).toBe('')
  })
})
