import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { saveMnemonic } from '../data/repo'
import { allItems, kanaItems, kanaMnemonics } from '../content'
import { lookAlike, mnemonicOf, relatedWords } from '../domain/mnemonic'
import { th } from '../i18n/th'
import { saveFailed } from '../ui/toast'
import type { ContentItem } from '../domain/types'

// What the teach card adds beyond meaning + example (PEDAGOGY §4, §7): kana mnemonic (yours wins) and
// look-alikes; kanji readings and words written with it.
export function TeachInfo({ item }: { item: ContentItem }) {
  const own = useLiveQuery(() => db.mnemonics.get(item.id), [item.id])
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const draft = mnemonicOf(item, kanaMnemonics)
  const mnemonic = own?.text ?? draft
  const alike = item.type === 'kana' ? lookAlike(item, kanaItems) : []
  const kr = item.kanji_readings
  const words = item.type === 'kanji' ? relatedWords(item, allItems) : []
  if (!mnemonic && !alike.length && !kr && !words.length) return null
  return (
    <div className="mt-3 flex w-full flex-col gap-2 text-left text-sm" onClick={e => e.stopPropagation()}>
      {mnemonic && !editing && (
        <div className="rounded-2xl bg-amber-50 p-3">
          <div className="text-xs font-semibold text-amber-800">💡 {th.game.mnemonic}</div>
          <div className="mt-1 text-base">{mnemonic}</div>
          {!own && <div className="text-xs text-amber-600">{th.game.mnemonicDraft}</div>}
          <button className="mt-1 text-xs text-slate-500 underline" onClick={() => { setText(mnemonic); setEditing(true) }}>{th.game.ownMnemonic}</button>
        </div>
      )}
      {editing && (
        <form className="flex gap-2"
          onSubmit={async e => { e.preventDefault(); if (text.trim()) { try { await saveMnemonic(item.id, text.trim()) } catch (err) { saveFailed(err); return } } setEditing(false) }}>
          <input autoFocus value={text} onChange={e => setText(e.target.value)} className="flex-1 rounded-lg border border-slate-300 px-2 py-1" />
          <button className="rounded-lg bg-shu-600 px-3 text-white">{th.save}</button>
        </form>
      )}
      {alike.length > 0 && (
        <div className="text-slate-600">⚠️ {th.game.lookAlike} {alike.map(a => <span key={a.id} lang="ja" className="font-jp text-lg">{a.japanese} ({a.romaji}) </span>)}</div>
      )}
      {kr && (
        <div className="grid grid-cols-[auto_1fr] gap-x-3 text-slate-700">
          <span className="text-slate-500">{th.game.onReading}</span><span lang="ja" className="font-jp">{kr.on.join('・') || '–'}</span>
          <span className="text-slate-500">{th.game.kunReading}</span><span lang="ja" className="font-jp">{kr.kun.join('・') || '–'}</span>
        </div>
      )}
      {words.length > 0 && (
        <div className="text-slate-700">
          <span className="text-slate-500">{th.game.relatedWords}: </span>
          {words.map(w => <span key={w.id} className="mr-3 inline-flex items-baseline gap-1"><span lang="ja" className="font-jp text-base">{w.japanese}</span><span lang="ja" className="text-xs text-slate-500">{w.reading}</span></span>)}
        </div>
      )}
    </div>
  )
}
