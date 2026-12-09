// Hold a spoken note: record → stop → Polaris transcribes (Parakeet) → the words come back once, when done.
import { ref } from 'vue'
import type { ReviewApi } from './api'

export type RecState = 'idle' | 'rec' | 'busy' | 'denied'

export function useRecorder(api: ReviewApi, onText: (text: string, ms: number | null) => void) {
  const state = ref<RecState>('idle')
  let rec: MediaRecorder | undefined

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const chunks: Blob[] = []
      rec = new MediaRecorder(stream)
      rec.ondataavailable = e => chunks.push(e.data)
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop())
        state.value = 'busy'
        const out = await api.transcribe(new Blob(chunks, { type: rec?.mimeType }))
        if (out?.text) onText(out.text, out.took_ms)
        state.value = 'idle'
      }
      rec.start()
      state.value = 'rec'
    }
    catch { state.value = 'denied' }
  }
  const stop = () => rec?.state === 'recording' && rec.stop()
  return { state, toggle: () => (state.value === 'rec' ? stop() : state.value === 'idle' ? start() : undefined) }
}
