import { Fragment, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { DEFAULT_SETTINGS, getProfile, quickQuest } from './data/repo'
import type { Quest } from './domain/planner'
import { SettingsContext } from './ui/settings'
import { Toaster } from './ui/toast'
import { Onboarding } from './screens/Onboarding'
import { Home } from './screens/Home'
import { Session } from './screens/Session'
import { Settings } from './screens/Settings'
import { Sources } from './screens/Sources'
import { Stats } from './screens/Stats'

type Screen = { name: 'home' } | { name: 'settings' } | { name: 'sources' } | { name: 'stats' } | { name: 'session'; quest: Quest }

// A stack of screens instead of a router: each screen opened pushes a history entry, so the phone's back button
// returns to the previous screen instead of leaving the app. shortcut: no deep links; add a router if they're needed.
export default function App() {
  const profile = useLiveQuery(async () => (await getProfile()) ?? null)
  // Each entry has its own id, so a new screen in the same place never reuses the old one's state.
  const [stack, setStack] = useState<{ screen: Screen; id: number }[]>([{ screen: { name: 'home' }, id: 0 }])
  const { screen, id } = stack[stack.length - 1]
  const nextId = useRef(1)
  const leaving = useRef(false) // a back is in flight: a second tap must not go past the app
  const starting = useRef(false) // a quick session is loading: a second tap must not open two
  const go = (s: Screen) => { history.pushState(null, ''); setStack(st => [...st, { screen: s, id: nextId.current++ }]) }
  const back = () => {
    if (leaving.current || stack.length <= 1) return
    leaving.current = true
    history.back()
  }
  const quick = async () => {
    if (starting.current) return
    starting.current = true
    try { go({ name: 'session', quest: await quickQuest() }) } finally { starting.current = false }
  }
  useEffect(() => {
    const pop = () => { leaving.current = false; setStack(st => (st.length > 1 ? st.slice(0, -1) : st)) }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  useEffect(() => { if (profile === null) setStack([{ screen: { name: 'home' }, id: 0 }]) }, [profile]) // after a reset, start over at Home

  let body: React.ReactNode = null
  if (profile === null) body = <Onboarding />
  else if (profile) {
    if (screen.name === 'session') body = <Session quest={screen.quest} onExit={back} />
    else if (screen.name === 'settings') body = <Settings profile={profile} onBack={back} onSources={() => go({ name: 'sources' })} />
    else if (screen.name === 'sources') body = <Sources onBack={back} />
    else if (screen.name === 'stats') body = <Stats profile={profile} onBack={back} />
    else
      body = (
        <Home profile={profile}
          onStart={quest => go({ name: 'session', quest })}
          onQuick={quick}
          onSettings={() => go({ name: 'settings' })} onStats={() => go({ name: 'stats' })} />
      )
  }

  return (
    <SettingsContext.Provider value={profile?.settings ?? DEFAULT_SETTINGS}>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Fragment key={id}>{body}</Fragment>
      </main>
      <Toaster />
    </SettingsContext.Provider>
  )
}
