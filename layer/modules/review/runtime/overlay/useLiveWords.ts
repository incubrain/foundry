// Live words while you talk: every time the recorder hands over a new slice, the whole take so far is transcribed again
// (one request at a time, so Parakeet never queues behind itself) and shown dim. Stopping waits for the last one and
// returns the final words, transcribed from the complete take.
import { ref } from 'vue'
import type { ReviewApi } from './api'

export function useLiveWords(api: ReviewApi) {
  const interim = ref('')
  let chunks: Blob[] = []
  let type = ''
  let inFlight: Promise<unknown> = Promise.resolve()
  let busy = false

  const whole = () => new Blob(chunks, { type })
  function begin(mime: string) {
    chunks = []
    type = mime
    interim.value = ''
  }
  function add(chunk: Blob) {
    if (!chunk.size) return
    chunks.push(chunk)
    if (busy) return
    busy = true
    inFlight = api.transcribe(whole()).then((out) => {
      if (out?.text) interim.value = out.text
    }).finally(() => (busy = false))
  }
  async function finish() {
    await inFlight
    const out = chunks.length ? await api.transcribe(whole()) : null
    interim.value = ''
    return out
  }
  return { interim, begin, add, finish }
}
