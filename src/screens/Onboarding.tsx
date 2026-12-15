import { useMemo, useRef, useState } from 'react'
import { allItems, itemById, kanaItems } from '../content'
import { addDays, dayKey } from '../domain/dates'
import { placementSize, samplePlacement } from '../domain/placement'
import { makeChoices } from '../domain/session'
import { pickMinutes, requiredMinutesPerDay } from '../domain/planner'
import { saveFailed } from '../ui/toast'
import { createProfile, savePlacement } from '../data/repo'
import type { StartLevel } from '../data/db'
import { ChoiceGrid } from '../ui/ChoiceGrid'
import { JpText } from '../ui/JpText'
import { th } from '../i18n/th'

export const MINUTES = [10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300]
export const SESSIONS = [25, 45, 50, 60]
const PER_GROUP = 4

type Step = 'welcome' | 'target' | 'minutes' | 'level' | 'placementIntro' | 'placement'

export function Onboarding() {
  const today = dayKey()
  const [step, setStep] = useState<Step>('welcome')
  const [targetDate, setTargetDate] = useState(addDays(today, 180))
  const [minutes, setMinutes] = useState(30)
  // Minutes/day needed for a fresh start to reach the chosen date; the default is the smallest option that covers it.
  const required = Math.ceil(requiredMinutesPerDay(allItems, () => false, today, targetDate))
  const toMinutes = () => { setMinutes(pickMinutes(required, MINUTES) ?? MINUTES[MINUTES.length - 1]); setStep('minutes') }
  const [level, setLevel] = useState<StartLevel>('zero')

  const finish = async (results: { itemId: string; correct: boolean }[] = []) => {
    // Placement first: profile creation flips App to Home.
    try {
      if (results.length) await savePlacement(results)
      await createProfile({ targetDate, minutesPerDay: minutes, startLevel: level })
    } catch (e) { saveFailed(e) }
  }

  const card = (title: string, body: React.ReactNode, action: React.ReactNode) => (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex-1">{body}</div>
      {action}
    </div>
  )
  const primary = (label: string, onClick: () => void, disabled = false) => (
    <button disabled={disabled} onClick={onClick} className="h-14 w-full rounded-2xl bg-shu-600 text-lg font-semibold text-white disabled:opacity-40">{label}</button>
  )

  switch (step) {
    case 'welcome':
      return card(th.onboarding.welcomeTitle,
        <div className="flex flex-col items-center gap-6 pt-8 text-center">
          <JpText ja="がんばろう!" className="text-5xl text-shu-600" />
          <p className="text-slate-600">{th.onboarding.welcomeBody}</p>
        </div>,
        primary(th.next, () => setStep('target')))
    case 'target':
      return card(th.onboarding.targetTitle,
        <>
          <input type="date" min={addDays(today, 1)} value={targetDate} onChange={e => setTargetDate(e.target.value)}
            className="h-14 w-full rounded-2xl border-2 border-slate-200 bg-white px-4 text-lg" />
          <p className="mt-2 text-sm text-slate-500">{th.onboarding.targetHint}</p>
        </>,
        primary(th.next, toMinutes, !targetDate || targetDate <= today))
    case 'minutes':
      return card(th.onboarding.minutesTitle,
        <>
          <p className="mb-3 text-sm text-slate-600">
            {required > MINUTES[MINUTES.length - 1] ? th.onboarding.tooShort : th.onboarding.minutesNeeded(required)}
          </p>
          <div className="grid grid-cols-3 gap-3">
            {MINUTES.map(m => (
              <button key={m} onClick={() => setMinutes(m)}
                className={`flex h-16 flex-col items-center justify-center rounded-2xl border-2 text-lg font-semibold ${m === minutes ? 'border-shu-500 bg-shu-50 text-shu-700' : 'border-slate-200 bg-white'}`}>
                {m} {th.onboarding.minutesUnit}
                {m < required && <span className="text-[11px] font-normal text-slate-400">{th.onboarding.belowNeeded}</span>}
              </button>
            ))}
          </div>
        </>,
        primary(th.next, () => setStep('level')))
    case 'level':
      return card(th.onboarding.levelTitle,
        <div className="flex flex-col gap-3">
          {(Object.keys(th.onboarding.levels) as StartLevel[]).map(l => (
            <button key={l} onClick={() => setLevel(l)}
              className={`h-14 rounded-2xl border-2 px-4 text-left font-semibold ${l === level ? 'border-shu-500 bg-shu-50 text-shu-700' : 'border-slate-200 bg-white'}`}>
              {th.onboarding.levels[l]}
            </button>
          ))}
        </div>,
        primary(th.next, () => (level === 'zero' ? void finish() : setStep('placementIntro'))))
    case 'placementIntro':
      return card(th.onboarding.placementTitle,
        <p className="text-slate-600">{th.onboarding.placementBody(placementSize(kanaItems, PER_GROUP))}</p>,
        <div className="flex flex-col gap-3">
          {primary(th.onboarding.placementStart, () => setStep('placement'))}
          <button onClick={() => void finish()} className="h-12 text-slate-500">{th.onboarding.placementSkip}</button>
        </div>)
    case 'placement':
      return <Placement onDone={finish} />
  }
}

function Placement({ onDone }: { onDone: (r: { itemId: string; correct: boolean }[]) => void }) {
  const ids = useMemo(() => samplePlacement(kanaItems, PER_GROUP, Math.random), [])
  const pool = useMemo(() => kanaItems.map(i => i.romaji), [])
  const [i, setI] = useState(0)
  const [results, setResults] = useState<{ itemId: string; correct: boolean }[]>([])
  const done = useRef(false)
  const item = itemById.get(ids[i])!
  const options = useMemo(() => makeChoices(item.romaji, pool, Math.random), [item, pool])

  const answer = (correct: boolean) => {
    const r = [...results, { itemId: item.id, correct }]
    if (i + 1 >= ids.length) { if (!done.current) { done.current = true; onDone(r) } }
    else { setResults(r); setI(i + 1) }
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="text-sm text-slate-500">{th.onboarding.placementQ} · {i + 1}/{ids.length}</div>
      <div className="flex min-h-56 items-center justify-center rounded-3xl bg-white shadow-sm">
        <JpText ja={item.japanese} className="text-8xl" />
      </div>
      <ChoiceGrid key={item.id} options={options} onPick={o => answer(o === item.romaji)} />
      <button onClick={() => answer(false)} className="h-12 text-slate-500">{th.onboarding.placementIdk}</button>
    </div>
  )
}
