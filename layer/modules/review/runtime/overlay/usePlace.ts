// Where a stop is on the site: goes to its page, waits for its element, brings it into view, and finds it again when the page
// changes under it.
import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { useEventListener, useMutationObserver, useThrottleFn } from '@vueuse/core'
import { findAnchor } from './anchor'
import { bring, inView } from './bring'
import { goTo, loadAgain } from './goTo'
import { findChange, pagesOf, samePage } from './places'
import { wasWorkedOn, type Stop } from './stops'
import type { ReviewCtx } from './types'

/** `nowhere`: it never had one place; `gone`: it had, and the page no longer shows it; `away`: they went to another page. */
export type PlaceState = 'looking' | 'found' | 'hidden' | 'gone' | 'nowhere' | 'away'
export const WAIT_MS = 6000
/** A page that has long been loaded shows what it has. */
const SETTLED_WAIT_MS = 1500
const EVERY_MS = 200
const pause = (ms: number) => new Promise(done => setTimeout(done, ms))

export function usePlace(stop: Ref<Stop | null>, ctx: ReviewCtx, route: Ref<string>, stale: Set<string>) {
  const el = shallowRef<Element | null>(null)
  const at = ref<Exclude<PlaceState, 'away'>>('looking')
  const page = ref('')
  let turn = 0
  let touched = false
  for (const type of ['wheel', 'touchmove', 'keydown'] as const) useEventListener(window, type, () => (touched = true), { capture: true, passive: true })

  const look = (s: Stop) => (s.change ? findChange(s.change, ctx.root) : s.thread.root.anchor ? findAnchor(s.thread.root.anchor, ctx.root, wasWorkedOn(s.thread)) : null)
  const lost = (s: Stop) => (s.thread?.root.anchor ? 'gone' : 'nowhere')
  const show = (hit: Element) => {
    el.value = hit
    const box = hit.getBoundingClientRect()
    at.value = box.width && box.height ? 'found' : 'hidden'
  }

  /** The first scroll is smooth on a page they were already on; images and the site's own scroll reset can undo it, so it is checked. */
  async function settle(hit: Element, mine: number, moved: boolean) {
    show(hit)
    touched = false
    await pause(0) // the card has its new height
    bring(hit, moved || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')
    for (const ms of [900, 900, 1500]) {
      await pause(ms)
      if (turn !== mine || touched || el.value !== hit) return
      if (!inView(hit)) bring(hit, 'instant')
    }
  }

  async function find() {
    const mine = ++turn
    const s = stop.value
    el.value = null
    at.value = 'looking'
    if (!s) return
    const pages = pagesOf(s, location.pathname)
    if (stale.delete(s.id)) return loadAgain(pages[0])
    for (const to of pages) {
      const moved = !samePage(location.pathname, to)
      if (!(await goTo(ctx, to))) continue
      if (turn !== mine) return
      const until = performance.now() + (moved || performance.now() < WAIT_MS ? WAIT_MS : SETTLED_WAIT_MS)
      do {
        const hit = look(s)
        page.value = location.pathname
        if (hit) return settle(hit, mine, moved)
        await pause(EVERY_MS)
        if (turn !== mine) return
      } while (performance.now() < until)
    }
    if (turn !== mine) return
    page.value = location.pathname
    at.value = lost(s)
  }

  const away = computed(() => at.value !== 'looking' && !samePage(route.value, page.value))
  const again = useThrottleFn(() => {
    const s = stop.value
    if (!s || at.value === 'looking' || (at.value === 'found' && el.value?.isConnected)) return
    const hit = away.value ? null : look(s)
    if (hit) return show(hit)
    if (el.value) at.value = lost(s)
    el.value = null
  }, 300, true, true)
  useMutationObserver(() => document.body, again, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] })

  watch(() => stop.value?.id, find, { immediate: true, flush: 'post' })
  return { el, find, state: computed<PlaceState>(() => (away.value ? 'away' : at.value)) }
}
