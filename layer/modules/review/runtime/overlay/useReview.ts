// What the overlay knows of the site: pick mode, its threads and where they are pinned, its sitting, and saving a new comment.
import { ref } from 'vue'
import { makeApi } from './api'
import { buildAnchor } from './anchor'
import { useAnchors } from './useAnchors'
import { usePicker } from './usePicker'
import { useThreads } from './useThreads'
import type { ReviewCtx } from './types'

export function useReview(ctx: ReviewCtx, host: HTMLElement) {
  const api = makeApi(ctx)
  const picker = usePicker(host)
  const { all: threads, state, route, refresh } = useThreads(api, ctx)
  const pins = useAnchors(threads, route, ctx.root)
  const busy = ref(false)
  const failed = ref(false)
  /** Left since this page loaded: no agent holds these, whatever it is fixing now. */
  const added = new Set<string>()

  async function save(text: string, voice: boolean) {
    const el = picker.picked.value
    if (!el || !text.trim()) return
    busy.value = true
    const row = await api.add({ route: route.value, text: text.trim(), voice, anchor: buildAnchor(el, picker.at.value, ctx.root) })
    busy.value = false
    failed.value = !row
    if (!row) return
    added.add(row.id)
    picker.clear()
    await refresh()
  }
  return { api, picker, pins, threads, state, route, busy, failed, added, save, refresh }
}
export type Review = ReturnType<typeof useReview>
