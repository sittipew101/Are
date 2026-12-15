interface Props { options: string[]; onPick: (o: string) => void; reveal?: { answer: string; picked: string } | null; lang?: 'ja' }

export function ChoiceGrid({ options, onPick, reveal, lang }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {options.map(o => {
        const state = !reveal ? '' : o === reveal.answer ? 'bg-emerald-100 border-emerald-500' : o === reveal.picked ? 'bg-rose-100 border-rose-400' : 'opacity-60'
        return (
          <button key={o} lang={lang} disabled={!!reveal} onClick={() => onPick(o)}
            className={`min-h-16 rounded-2xl border-2 border-slate-200 bg-white px-2 font-semibold leading-snug active:scale-95 transition ${lang ? 'font-jp text-3xl' : o.length <= 6 ? 'text-xl' : 'text-base'} ${state}`}>
            {o}
          </button>
        )
      })}
    </div>
  )
}
