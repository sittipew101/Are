import { useEffect, useState } from 'react'
import { th } from '../i18n/th'

const listeners = new Set<(msg: string) => void>()
export const showToast = (msg: string) => listeners.forEach(l => l(msg))

// For any storage write the UI fires: log, then tell the user in Thai.
export const saveFailed = (e: unknown) => { console.error(e); showToast(th.errors.saveFailed) }

export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const l = (m: string) => { setMsg(m); clearTimeout(t); t = setTimeout(() => setMsg(null), 5000) }
    listeners.add(l)
    return () => { listeners.delete(l); clearTimeout(t) }
  }, [])
  if (!msg) return null
  return (
    <div role="alert" className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl bg-rose-600 p-4 text-center font-semibold text-white shadow-lg"
      onClick={() => setMsg(null)}>
      {msg}
    </div>
  )
}
