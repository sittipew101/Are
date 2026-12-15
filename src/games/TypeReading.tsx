import { useRef, useState } from 'react'
import { checkReading, previewKana } from '../domain/reading'
import { th } from '../i18n/th'
import { Feedback } from './Feedback'
import type { GameProps } from './types'

// Production: type the reading of a kanji or word you already recognise (PEDAGOGY §5).
// The word is shown without furigana; its meaning is the cue (一日 the 1st vs one day).
export function TypeReading({ items, view, onAnswer, onDone }: GameProps) {
  const [i, setI] = useState(0)
  const [text, setText] = useState('')
  const [result, setResult] = useState<{ ok: boolean; hint?: 'n' } | null>(null)
  const [busy, setBusy] = useState(false)
  const shownAt = useRef(Date.now())
  const item = items[i]

  const next = () => {
    if (i + 1 >= items.length) return onDone()
    setI(i + 1); setText(''); setResult(null); shownAt.current = Date.now()
  }
  const submit = async (input: string) => {
    if (busy || result) return
    const r = checkReading(input, item)
    setBusy(true)
    const saved = await onAnswer({ itemId: item.id, game: 'type', correct: r.ok, ms: Date.now() - shownAt.current })
    setBusy(false)
    if (!saved) return
    setResult(r)
    if (r.ok) setTimeout(next, r.hint ? 2200 : 700)
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <h2 className="text-center font-semibold text-slate-600">{th.game.typeTitle}</h2>
      <div className="flex min-h-48 flex-col items-center justify-center rounded-3xl bg-white p-4 shadow-sm">
        <span lang="ja" className={`font-jp ${item.japanese.length <= 2 ? 'text-7xl' : 'text-5xl'}`}>{item.japanese}</span>
        <span className="mt-3 text-slate-500">{view.answer(item)}</span>
      </div>
      {result && !result.ok ? (
        <Feedback item={item} answer={item.reading} onNext={next} />
      ) : (
        <>
          <input key={i} autoFocus lang="ja" value={text} readOnly={!!result} aria-label={th.game.typeTitle}
            autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) void submit(text) }} // 229: Safari's IME-confirm Enter
            className={`h-14 rounded-2xl border-2 bg-white px-4 text-center text-2xl ${result?.ok ? 'border-emerald-500' : 'border-slate-200'}`} />
          <div lang="ja" className="min-h-8 text-center font-jp text-2xl text-slate-600">{text && previewKana(text, item)}</div>
          {result?.hint && <div className="rounded-2xl bg-amber-50 p-3 text-center text-sm text-amber-900">{th.game.nHint}</div>}
          {!result && (
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => void submit('')} className="h-12 rounded-2xl border-2 border-slate-200 text-slate-500">{th.onboarding.placementIdk}</button>
              <button onClick={() => void submit(text)} disabled={!text.trim()} className="h-12 rounded-2xl bg-shu-600 font-semibold text-white disabled:opacity-40">{th.game.check}</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
