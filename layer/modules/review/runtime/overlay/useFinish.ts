// "Finish review", the only send. With something for an agent to do, Polaris first looks through the site's logs once: what it finds
// joins the comments, and the next click sends. One POST then queues ONE agent run. With nothing to do it only closes.
import { computed, ref } from 'vue'
import { flushLogs } from './logs'
import type { ReviewApi } from './api'

/** Framed in Polaris: tell the frame's host (its origin is checked there); in a tab: try to close it. */
export function leave() {
  if (window.parent === window) return window.close()
  // `ended` is all that a Polaris from before the walk listens for; a later one has closed the frame by then.
  for (const type of ['polaris-review:finished', 'polaris-review:ended']) window.parent.postMessage({ type }, '*')
}

export const logsNote = (n: number) =>
  `${n} ${n === 1 ? 'problem' : 'problems'} from the site’s logs joined your comments. Delete any you don’t want, then finish.`
const LABELS = { idle: 'Finish review', reading: 'Checking the site’s logs…', sending: 'Sending…' }

export interface FinishSteps {
  /** Whether an agent has something to do, by Polaris's fresh word. */
  unsent: () => Promise<boolean>
  changed: () => Promise<unknown>
  /** The logs added comments: show them. */
  found: () => void
  done: (sent: boolean) => void
}

export function useFinish(api: ReviewApi, { unsent, changed, found, done }: FinishSteps) {
  const busy = ref(false)
  const phase = ref<keyof typeof LABELS>('idle')
  const note = ref('')
  let read = false

  /** True when the logs added something: it is shown first, and the next click sends. */
  async function logs(): Promise<boolean> {
    phase.value = 'reading'
    await flushLogs()
    const added = await api.reviewLogs()
    read = true
    if (!added) return false
    note.value = logsNote(added)
    await changed()
    found()
    return true
  }

  async function send(): Promise<void> {
    note.value = ''
    const open = await unsent()
    if (open && !read && await logs()) return
    if (open) phase.value = 'sending'
    const outcome = open ? await api.end() : null
    if (outcome && !outcome.ok && outcome.reason === 'failed') return void (note.value = 'Could not reach Polaris. Try again.')
    done(!!outcome?.ok)
    leave()
  }

  async function finish() {
    if (busy.value) return
    busy.value = true
    await send()
    phase.value = 'idle'
    busy.value = false
  }
  return { busy, label: computed(() => LABELS[phase.value]), note, finish }
}
