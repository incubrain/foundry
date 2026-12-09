// "End review" — the only send. One POST; Polaris queues ONE agent run for this site's open threads.
import { ref } from 'vue'
import { refAutoReset } from '@vueuse/core'
import { endNote } from './sitting'
import type { ReviewApi } from './api'

export function useEnd(api: ReviewApi, changed: () => void) {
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
  }
  return { sending, sent, note, end }
}
