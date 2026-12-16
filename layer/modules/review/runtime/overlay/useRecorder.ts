// A spoken note: tap to start, tap again to stop (never hold-to-talk). Words stream in while you talk (useLiveWords);
// on stop Polaris transcribes the whole take (Parakeet) and the final words come back once.
import { computed, ref } from 'vue'
import { useNow } from '@vueuse/core'
import { useLiveWords } from './useLiveWords'
import type { ReviewApi } from './api'

export type RecState = 'idle' | 'rec' | 'busy' | 'denied'
/** How often the recorder hands over a slice — and so how often the live words refresh. */
const SLICE_MS = 1200

export function useRecorder(api: ReviewApi, onText: (text: string, ms: number | null) => void) {
  const state = ref<RecState>('idle')
  const since = ref(0)
  const now = useNow({ interval: 1000 })
  const clock = computed(() => {
    const s = Math.max(0, Math.round((now.value.getTime() - since.value) / 1000))
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  })
  const live = useLiveWords(api)
  let rec: MediaRecorder | undefined

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      rec = new MediaRecorder(stream)
      live.begin(rec.mimeType)
      rec.ondataavailable = e => live.add(e.data)
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop())
        state.value = 'busy'
        const out = await live.finish()
        if (out?.text) onText(out.text, out.took_ms)
        state.value = 'idle'
      }
      rec.start(SLICE_MS)
      since.value = Date.now()
      state.value = 'rec'
    }
    catch { state.value = 'denied' }
  }
  const stop = () => rec?.state === 'recording' && rec.stop()
  const toggle = () => (state.value === 'rec' ? stop() : state.value === 'idle' ? start() : undefined)
  return { state, clock, interim: live.interim, toggle }
}
