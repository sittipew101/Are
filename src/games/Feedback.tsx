import { useEffect } from 'react'
import { JpText } from '../ui/JpText'
import { speak } from '../audio/speak'
import { th } from '../i18n/th'
import { TeachInfo } from './TeachInfo'
import type { ContentItem } from '../domain/types'

// After a wrong answer (PEDAGOGY §6): the item with its reading, the right answer, the mnemonic / look-alike /
// kanji readings, and its audio. Waits for the learner instead of flashing past.
export function Feedback({ item, answer, onNext }: { item: ContentItem; answer: string; onNext: () => void }) {
  useEffect(() => { speak(item) }, [item])
  return (
    <div role="status" className="flex flex-col items-center gap-2 rounded-3xl border-2 border-rose-200 bg-white p-4">
      <JpText ja={item.japanese} reading={item.reading} ruby={item.ruby} romaji={item.romaji} forceRomaji forceFurigana className="text-5xl" />
      <div className="text-sm text-slate-500">{th.game.rightAnswer}</div>
      <div className="text-xl font-semibold text-emerald-700">{answer}</div>
      <TeachInfo item={item} />
      <button autoFocus onClick={onNext} className="mt-2 h-12 w-full rounded-2xl bg-shu-600 font-semibold text-white">{th.next}</button>
    </div>
  )
}
