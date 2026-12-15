import { useState } from 'react'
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

type Screen = { name: 'home' } | { name: 'settings' } | { name: 'sources' } | { name: 'session'; quest: Quest }

// shortcut: screen state instead of a router (no deep links / browser back); add a router if screens grow.
export default function App() {
  const profile = useLiveQuery(async () => (await getProfile()) ?? null)
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const home = () => setScreen({ name: 'home' })

  let body: React.ReactNode = null
  if (profile === null) body = <Onboarding />
  else if (profile) {
    if (screen.name === 'session') body = <Session quest={screen.quest} onExit={home} />
    else if (screen.name === 'settings') body = <Settings profile={profile} onBack={home} onSources={() => setScreen({ name: 'sources' })} />
    else if (screen.name === 'sources') body = <Sources onBack={() => setScreen({ name: 'settings' })} />
    else
      body = (
        <Home profile={profile}
          onStart={quest => setScreen({ name: 'session', quest })}
          onQuick={async () => setScreen({ name: 'session', quest: await quickQuest() })}
          onSettings={() => setScreen({ name: 'settings' })} />
      )
  }

  return (
    <SettingsContext.Provider value={profile?.settings ?? DEFAULT_SETTINGS}>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
        {body}
      </main>
      <Toaster />
    </SettingsContext.Provider>
  )
}
