// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { hasJapaneseVoice } from './speak'

const install = (voices: { lang: string }[]) => {
  const target = new EventTarget()
  Object.assign(target, { getVoices: () => voices, speak() {}, cancel() {} })
  ;(window as unknown as { speechSynthesis: unknown }).speechSynthesis = target
  return target
}
afterEach(() => { delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis })

describe('hasJapaneseVoice', () => {
  it('is true when a ja voice is listed', async () => {
    install([{ lang: 'en-US' }, { lang: 'ja-JP' }])
    expect(await hasJapaneseVoice()).toBe(true)
  })
  it('waits for voices that load late', async () => {
    const voices: { lang: string }[] = []
    const t = install(voices)
    const p = hasJapaneseVoice(500)
    voices.push({ lang: 'ja-JP' }); t.dispatchEvent(new Event('voiceschanged'))
    expect(await p).toBe(true)
  })
  it('is false without speech synthesis or without a ja voice (after the timeout)', async () => {
    expect(await hasJapaneseVoice(50)).toBe(false)
    install([{ lang: 'en-US' }])
    expect(await hasJapaneseVoice(50)).toBe(false)
  })
})
