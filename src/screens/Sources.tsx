import { th } from '../i18n/th'

// EDRDG licence §3: apps must acknowledge JMdict/KANJIDIC on a screen reachable from a menu.
const SOURCES = [
  { name: 'JMdict', what: th.sources.jmdict, url: 'https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project', license: 'CC BY-SA 4.0' },
  { name: 'KANJIDIC2', what: th.sources.kanjidic, url: 'https://www.edrdg.org/wiki/index.php/KANJIDIC_Project', license: 'CC BY-SA 4.0' },
  { name: 'JLPT N5 list — Jonathan Waller', what: th.sources.waller, url: 'https://www.tanos.co.uk/jlpt/', license: 'CC BY' },
  { name: 'yomitan-jlpt-vocab — stephenmk', what: th.sources.yomitan, url: 'https://github.com/stephenmk/yomitan-jlpt-vocab', license: 'CC BY-SA 4.0' },
  { name: 'Tatoeba (Tanaka Corpus)', what: th.sources.tatoeba, url: 'https://tatoeba.org/', license: 'CC BY 2.0 FR' },
  { name: 'kuromoji.js + IPADIC', what: th.sources.kuromoji, url: 'https://github.com/takuyaa/kuromoji.js', license: 'Apache-2.0 / IPADIC licence' },
  { name: 'Noto Sans JP / Noto Sans Thai', what: th.sources.fonts, url: 'https://fonts.google.com/noto', license: 'SIL OFL 1.1' },
]

const Link = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-shu-700 underline underline-offset-2">{children}</a>
)

export function Sources({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <button onClick={onBack} className="self-start text-slate-500">← {th.back}</button>
      <h1 className="text-2xl font-bold">{th.sources.title}</h1>
      <ul className="flex flex-col gap-3">
        {SOURCES.map(s => (
          <li key={s.name} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="font-semibold"><Link href={s.url}>{s.name}</Link></div>
            <div className="text-sm text-slate-600">{s.what} · {s.license}</div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-600">
        {th.sources.edrdg} <Link href="https://www.edrdg.org/edrdg/licence.html">EDRDG licence</Link>.{' '}
        {th.sources.shareAlike} <Link href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</Link>.
      </p>
      <p className="text-sm text-slate-600">{th.sources.thai}</p>
    </div>
  )
}
