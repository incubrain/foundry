// Pins: every thread's anchor, re-found as the page changes (resize, edits, HMR) — never on scroll.
// A pin is absolutely positioned in DOCUMENT coordinates, so it scrolls with the page natively (no JS lag).
import { computed, ref, type Ref } from 'vue'
import { useEventListener, useMutationObserver, useResizeObserver, useThrottleFn } from '@vueuse/core'
import { findAnchor } from './anchor'
import { pinAt } from './pinAt'
import { isFixed, isVerified, wasWorkedOn } from './stops'
import { routeOf, type PinState, type Thread } from './types'

export interface Pin { thread: Thread, el: Element | null, state: PinState, here: boolean, style: Record<string, string> }

/** queued → fixed (an agent says so, waiting on you) → verified. A fix often rewrites the very element, so fixed outranks moved. */
export function pinState(t: Thread, found: boolean): PinState {
  if (isVerified(t)) return 'verified'
  if (isFixed(t)) return 'fixed'
  return found ? 'queued' : 'moved'
}

export function useAnchors(threads: Ref<Thread[]>, route: Ref<string>, root?: string) {
  const layout = ref(0)
  const bump = useThrottleFn(() => layout.value++, 200, true, true)
  useEventListener(window, 'resize', bump)
  useResizeObserver(document.body, bump)
  useMutationObserver(() => document.body, bump, { childList: true, subtree: true, characterData: true })

  return computed<Pin[]>(() => {
    void layout.value
    return threads.value.map((thread) => {
      const here = routeOf(thread.root.ref) === route.value
      const el = here && thread.root.anchor ? findAnchor(thread.root.anchor, root, wasWorkedOn(thread)) : null
      const found = !!el?.isConnected
      return { thread, el: found ? el : null, here, state: pinState(thread, found || !here || !thread.root.anchor), style: found ? pinAt(el!) : {} }
    })
  })
}
