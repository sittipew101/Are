import { useSettings } from './settings'
import type { Ruby } from '../domain/types'

interface Props {
  ja: string; reading?: string; ruby?: Ruby; romaji?: string
  className?: string; forceRomaji?: boolean; forceFurigana?: boolean
}

// Japanese text honoring the furigana/romaji toggles. Per-kanji furigana when ruby segments exist
// (built at build time); otherwise one reading over the whole word when it differs (kanji).
export function JpText({ ja, reading, ruby, romaji, className = '', forceRomaji, forceFurigana }: Props) {
  const { furigana, romaji: showRomaji } = useSettings()
  const withReading = furigana || forceFurigana
  const rt = (r: string) => <rt className="text-[0.4em]">{r}</rt>
  let body: React.ReactNode = <span>{ja}</span>
  if (withReading && ruby) body = <span>{ruby.map(([t, r], n) => (r ? <ruby key={n}>{t}{rt(r)}</ruby> : <span key={n}>{t}</span>))}</span>
  else if (withReading && reading && reading !== ja) body = <ruby>{ja}{rt(reading)}</ruby>
  return (
    <span lang="ja" className={`inline-flex flex-col items-center font-jp leading-tight ${className}`}>
      {body}
      {(showRomaji || forceRomaji) && romaji && <span lang="en" className="text-[0.35em] font-sans text-slate-500">{romaji}</span>}
    </span>
  )
}
