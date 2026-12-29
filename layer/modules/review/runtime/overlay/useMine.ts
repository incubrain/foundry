// The operator's own comments that nobody has fixed yet, one at a time in the same card as the walk.
import { computed, ref, watch, type Ref } from 'vue'
import { commentStop, isOpen } from './stops'
import type { Thread } from './types'

export function useMine(threads: Ref<Thread[]>) {
  const at = ref('')
  let last = 0
  const list = computed(() => threads.value.filter(isOpen).map(commentStop))
  const index = computed(() => Math.max(0, list.value.findIndex(s => s.id === at.value)))
  const stop = computed(() => list.value[index.value] ?? null)
  const show = (i: number) => {
    last = Math.max(0, Math.min(i, list.value.length - 1))
    at.value = list.value[last]?.id ?? ''
  }
  // A deleted one gives its place to the next.
  watch(list, (now) => {
    if (!now.some(s => s.id === at.value)) show(last)
  })
  return { list, index, stop, show, open: (id: string) => show(Math.max(0, list.value.findIndex(s => s.id === id))) }
}
