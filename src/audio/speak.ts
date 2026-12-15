// Pre-generated audio (e.g. VOICEVOX) wins when the item has a file; otherwise the browser's ja-JP voice.
export function speak(item: { japanese: string; audio?: string }) {
  if (item.audio) {
    new Audio(item.audio).play().catch(() => tts(item.japanese))
    return
  }
  tts(item.japanese)
}

function tts(text: string) {
  if (!('speechSynthesis' in window)) return
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ja-JP'
  const voice = speechSynthesis.getVoices().find(v => v.lang.startsWith('ja'))
  if (voice) u.voice = voice
  speechSynthesis.cancel()
  speechSynthesis.speak(u)
}

// Listening rounds need a ja-JP voice; voices often load after the page (voiceschanged).
export function hasJapaneseVoice(timeoutMs = 1000): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return Promise.resolve(false)
  const has = () => speechSynthesis.getVoices().some(v => v.lang.startsWith('ja'))
  if (has()) return Promise.resolve(true)
  return new Promise(resolve => {
    const done = (v: boolean) => { speechSynthesis.removeEventListener('voiceschanged', check); clearTimeout(t); resolve(v) }
    const check = () => { if (has()) done(true) }
    const t = setTimeout(() => done(has()), timeoutMs)
    speechSynthesis.addEventListener('voiceschanged', check)
  })
}
