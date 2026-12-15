// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Sources } from './Sources'

afterEach(cleanup)

describe('Sources screen', () => {
  it('credits every content source with its licence link', () => {
    render(<Sources onBack={() => {}} />)
    const hrefs = screen.getAllByRole('link').map(a => a.getAttribute('href'))
    for (const url of [
      'https://www.edrdg.org/edrdg/licence.html',
      'https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project',
      'https://www.edrdg.org/wiki/index.php/KANJIDIC_Project',
      'https://www.tanos.co.uk/jlpt/',
      'https://github.com/stephenmk/yomitan-jlpt-vocab',
      'https://tatoeba.org/',
      'https://creativecommons.org/licenses/by-sa/4.0/',
      'https://github.com/takuyaa/kuromoji.js',
      'https://fonts.google.com/noto',
    ]) expect(hrefs).toContain(url)
    expect(screen.getByText(/ความหมายภาษาไทยเป็นฉบับร่าง/)).toBeTruthy()
  })
  it('opens links in a new tab safely', () => {
    render(<Sources onBack={() => {}} />)
    for (const a of screen.getAllByRole('link')) expect(a.getAttribute('rel')).toBe('noreferrer')
  })
  it('goes back', () => {
    const onBack = vi.fn()
    render(<Sources onBack={onBack} />)
    fireEvent.click(screen.getByRole('button', { name: /กลับ/ }))
    expect(onBack).toHaveBeenCalled()
  })
})
