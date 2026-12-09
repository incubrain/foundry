// Pins: every thread's anchor, re-found as the page changes (scroll, resize, edits, HMR).
import { computed, ref, type Ref } from 'vue'
import { useEventListener, useMutationObserver, useThrottleFn } from '@vueuse/core'
import { findAnchor } from './anchor'
import type { PinState, Thread } from './types'

export interface Pin { thread: Thread, n: number, el: Element | null, state: PinState, x: number, y: number }

/**
 * queued → fixed (an agent says so, waiting on you) → verified. A fix often rewrites the very element, so fixed outranks
 *  moved (it is still checkable from the pill list); an unfound element that is not fixed yet = moved.
 */
export function pinState(t: Thread, found: boolean): PinState {
  const done = t.root.done_in ?? ''
  if (done.startsWith('verified:')) return 'verified'
  if (done.startsWith('fix:') && t.root.status === 'resolved') return 'fixed'
  return found ? 'queued' : 'moved'
}

export function useAnchors(threads: Ref<Thread[]>, root?: string) {
  const structure = ref(0)
  const layout = ref(0)
  const bumpLayout = useThrottleFn(() => layout.value++, 80, true, true)
  const bumpStructure = useThrottleFn(() => {
    structure.value++
    layout.value++
  }, 250, true, true)
  useEventListener(window, 'scroll', bumpLayout, { passive: true, capture: true })
  useEventListener(window, 'resize', bumpStructure)
  useMutationObserver(() => document.body, bumpStructure, { childList: true, subtree: true, characterData: true })

  const found = computed(() => {
    void structure.value
    return threads.value.map(t => (t.root.anchor ? findAnchor(t.root.anchor, root) : null))
  })
  return computed<Pin[]>(() => {
    void layout.value
    return threads.value.map((thread, i) => {
      const el = found.value[i]
      const r = el?.isConnected ? el.getBoundingClientRect() : undefined
      return { thread, n: i + 1, el: r && el ? el : null, state: pinState(thread, !!r), x: r?.left ?? 0, y: r?.top ?? 0 }
    })
  })
}
