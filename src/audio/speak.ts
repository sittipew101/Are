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
