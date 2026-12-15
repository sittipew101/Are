import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { saveMeaningFix } from '../data/repo'
import { th } from '../i18n/th'
import { saveFailed } from '../ui/toast'
import type { ContentItem } from '../domain/types'

// (A4) Thai meaning with "unverified" badge and an inline fix form; user fixes override the draft.
export function MeaningLine({ item }: { item: ContentItem }) {
  const fix = useLiveQuery(() => db.meaningFixes.get(item.id), [item.id])
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const meaning = fix?.meaning_th ?? item.meaning_th
  if (!meaning && !item.meaning_en) return null
  return (
    <div className="mt-3 text-center text-sm">
      <div className="text-lg">{meaning || item.meaning_en}</div>
      {!fix && item.th_unverified && <div className="text-xs text-amber-600">{th.game.unverified}</div>}
      {meaning && !editing && (
        <button className="mt-1 text-xs text-slate-500 underline" onClick={e => { e.stopPropagation(); setText(meaning); setEditing(true) }}>
          {th.game.reportWrong}
        </button>
      )}
      {editing && (
        <form className="mt-2 flex gap-2" onClick={e => e.stopPropagation()}
          onSubmit={async e => { e.preventDefault(); if (text.trim()) { try { await saveMeaningFix(item.id, text.trim()) } catch (err) { saveFailed(err); return } } setEditing(false) }}>
          <input autoFocus value={text} onChange={e => setText(e.target.value)} placeholder={th.game.fixPlaceholder}
            className="flex-1 rounded-lg border border-slate-300 px-2 py-1" />
          <button className="rounded-lg bg-shu-600 px-3 text-white">{th.save}</button>
        </form>
      )}
    </div>
  )
}
