// "End review" — the only send, in two steps. First click: Polaris reads the logs once; findings land as threads, so
// the panel opens on them and the next click sends. None found (or no answer): it sends straight away. One POST then
// queues ONE agent run for this site's open threads; the page says it is done and closes itself where it can.
import { computed, ref } from 'vue'
import { refAutoReset } from '@vueuse/core'
import { flushLogs } from './logs'
import { endNote } from './sitting'
import type { ReviewApi } from './api'

/** Framed in Polaris: tell the frame's host (its origin is checked there); in a tab: try to close it. */
export function leave() {
  if (window.parent !== window) window.parent.postMessage({ type: 'polaris-review:ended' }, '*')
  else window.close()
}

export const logsNote = (n: number) =>
  `${n} ${n === 1 ? 'issue' : 'issues'} from the logs added. Remove any you don't want, then End again`
const LABELS = { idle: 'End review', reading: 'Reading the logs…', sending: 'Sending…' }

export function useEnd(api: ReviewApi, changed: () => void, ended: () => void, found: () => void = () => {}) {
  const phase = ref<keyof typeof LABELS>('idle')
  const sent = ref(false)
  const note = refAutoReset('', 6000)
  const armed = ref('') // the logs note; set = the log read is done and the next click sends

  async function read(): Promise<boolean> {
    phase.value = 'reading'
    await flushLogs()
    const added = await api.reviewLogs()
    phase.value = 'idle'
    if (!added) return false
    armed.value = logsNote(added)
    changed()
    found()
    return true
  }

  async function end() {
    if (phase.value !== 'idle' || (!armed.value && await read())) return
    phase.value = 'sending'
    note.value = armed.value = ''
    const outcome = await api.end()
    phase.value = 'idle'
    if (outcome.ok) sent.value = true
    else note.value = endNote(outcome)
    changed()
    if (outcome.ok && outcome.closed) {
      ended()
      leave()
    }
  }
  const busy = computed(() => phase.value !== 'idle')
  return { busy, label: computed(() => LABELS[phase.value]), sent, note, armed, end }
}
