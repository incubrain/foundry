// "End review" — the only send. One POST; Polaris queues ONE agent run for this site's open threads, stops this dev
// server and raises itself on the pending item. The page then says it is done and closes itself where it can.
import { ref } from 'vue'
import { refAutoReset } from '@vueuse/core'
import { endNote } from './sitting'
import type { ReviewApi } from './api'

/** Framed in Polaris: tell the frame's host (its origin is checked there); in a tab: try to close it. */
export function leave() {
  if (window.parent !== window) window.parent.postMessage({ type: 'polaris-review:ended' }, '*')
  else window.close()
}

export function useEnd(api: ReviewApi, changed: () => void, ended: () => void) {
  const sending = ref(false)
  const sent = ref(false)
  const note = refAutoReset('', 6000)

  async function end() {
    if (sending.value) return
    sending.value = true
    note.value = ''
    const outcome = await api.end()
    sending.value = false
    if (outcome.ok) sent.value = true
    else note.value = endNote(outcome)
    changed()
    if (outcome.ok && outcome.closed) {
      ended()
      leave()
    }
  }
  return { sending, sent, note, end }
}
