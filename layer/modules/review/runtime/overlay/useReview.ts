// The overlay's whole state: pick mode, this route's threads, their pins, the site's sitting, and saving a new comment.
import { computed, ref } from 'vue'
import { makeApi } from './api'
import { buildAnchor } from './anchor'
import { useAnchors } from './useAnchors'
import { usePicker } from './usePicker'
import { useThreads } from './useThreads'
import type { ReviewCtx } from './types'

export function useReview(ctx: ReviewCtx, host: HTMLElement) {
  const api = makeApi(ctx)
  const picker = usePicker(host)
  const { all, state, route, refresh } = useThreads(api, ctx)
  const pins = useAnchors(all, route, ctx.root)
  const here = computed(() => pins.value.filter(p => p.here))
  const busy = ref(false)

  async function save(text: string, voice: boolean) {
    const el = picker.picked.value
    if (!el || !text.trim()) return
    busy.value = true
    const row = await api.add({ route: route.value, text: text.trim(), voice, anchor: buildAnchor(el, picker.at.value, ctx.root) })
    busy.value = false
    if (!row) return
    picker.clear()
    await refresh()
  }
  return { api, picker, pins, here, state, busy, save, refresh }
}
