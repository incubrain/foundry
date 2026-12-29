// One comment's actions until it is sent: reword it, add more to it (a reply), or delete it.
import { ref, watch } from 'vue'
import { refAutoReset } from '@vueuse/core'
import type { ReviewApi } from './api'

export type CardMode = 'view' | 'edit' | 'more'

export function useCardActions(api: ReviewApi, id: () => string, changed: () => void) {
  const mode = ref<CardMode>('view')
  const failed = ref(false)
  /** Delete asks once: the first click arms it for a few seconds. */
  const armed = refAutoReset(false, 3000)

  async function run(done: Promise<boolean>) {
    failed.value = !(await done)
    if (failed.value) return
    mode.value = 'view'
    changed()
  }
  const save = (text: string, voice: boolean) =>
    run(mode.value === 'edit' ? api.edit(id(), text.trim()) : api.reply(id(), text.trim(), voice))
  const remove = () => {
    if (!armed.value) return void (armed.value = true)
    void run(api.remove(id()))
  }
  const setMode = (m: CardMode) => void (mode.value = m)
  watch(id, () => {
    mode.value = 'view'
    armed.value = failed.value = false
  })
  return { mode, failed, armed, save, remove, setMode }
}
