import { JpText } from '../ui/JpText'
import type { Example } from '../domain/types'

// One example sentence with furigana, its English line, and a link to the Tatoeba sentence (shows the author).
export function ExampleLine({ example }: { example: Example }) {
  const id = example.source.match(/^tatoeba:(\d+)$/)?.[1]
  return (
    <div className="mt-4 w-full rounded-2xl bg-stone-50 p-3 text-left" onClick={e => e.stopPropagation()}>
      <JpText ja={example.ja} ruby={example.ruby} className="text-lg !items-start" />
      <div lang="en" className="mt-1 text-sm text-slate-600">{example.en}</div>
      {id && (
        <a href={`https://tatoeba.org/sentences/${id}`} target="_blank" rel="noreferrer" className="text-xs text-slate-400 underline">
          Tatoeba #{id}
        </a>
      )}
    </div>
  )
}
