import type { Ref } from 'vue'

/**
 * One slide at a time in a scroll-snapping `track`: swiped, or moved with the buttons and
 * the arrow, Home and End keys. `index` follows the track when a swipe comes to rest.
 */
export function useCarousel(track: Ref<HTMLElement | null>) {
  const index = ref(0)
  const motion = usePreferredReducedMotion()
  const slides = () => [...(track.value?.children ?? [])] as HTMLElement[]

  function go(to: number) {
    const all = slides()
    if (!track.value || !all.length) return
    const i = Math.max(0, Math.min(all.length - 1, to))
    track.value.scrollTo({ left: all[i]!.offsetLeft - all[0]!.offsetLeft, behavior: motion.value === 'reduce' ? 'auto' : 'smooth' })
    index.value = i
  }

  useScroll(track, {
    onStop() {
      const t = track.value
      const all = slides()
      if (!t || all.length < 2) return
      const step = all[1]!.offsetLeft - all[0]!.offsetLeft
      const atEnd = t.scrollLeft >= t.scrollWidth - t.clientWidth - 2
      index.value = atEnd ? all.length - 1 : Math.max(0, Math.min(all.length - 1, Math.round(t.scrollLeft / step)))
    },
  })

  const moves: Record<string, () => number> = {
    ArrowRight: () => index.value + 1,
    ArrowLeft: () => index.value - 1,
    Home: () => 0,
    End: () => slides().length - 1,
  }
  function onKey(e: KeyboardEvent) {
    const move = moves[e.key]
    if (!move) return
    e.preventDefault()
    go(move())
  }

  return { index, go, onKey }
}
