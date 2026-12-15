import { useSettings } from './settings'

interface Props { ja: string; reading?: string; romaji?: string; className?: string; forceRomaji?: boolean }

// Japanese text honoring the furigana/romaji toggles. Furigana shows only when the reading differs (kanji).
export function JpText({ ja, reading, romaji, className = '', forceRomaji }: Props) {
  const { furigana, romaji: showRomaji } = useSettings()
  return (
    <span lang="ja" className={`inline-flex flex-col items-center font-jp leading-tight ${className}`}>
      {furigana && reading && reading !== ja ? (
        <ruby>{ja}<rt className="text-[0.4em]">{reading}</rt></ruby>
      ) : (
        <span>{ja}</span>
      )}
      {(showRomaji || forceRomaji) && romaji && <span lang="en" className="text-[0.35em] font-sans text-slate-500">{romaji}</span>}
    </span>
  )
}
