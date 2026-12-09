// The current route's threads and the site's sitting from Polaris, kept fresh on ONE visible-only poll
// (an agent may mark a fix while the page is open).
import { ref, watch } from 'vue'
import { useDocumentVisibility, useEventListener, useIntervalFn } from '@vueuse/core'
import type { ReviewApi } from './api'
import type { SiteState } from './sitting'
import type { ReviewCtx, Thread } from './types'

export function useThreads(api: ReviewApi, ctx: ReviewCtx) {
  const threads = ref<Thread[]>([])
  const state = ref<SiteState | null>(null)
  const route = ref(location.pathname)
  const visible = useDocumentVisibility()

  async function refresh() {
    const mine = route.value
    const [next, sitting] = await Promise.all([api.threads(mine), api.state()])
    if (sitting) state.value = sitting
    if (mine === route.value) threads.value = next.filter(t => t.root.status !== 'removed')
  }
  const sync = () => {
    route.value = location.pathname
  }
  ctx.nuxtApp.hook('page:finish', sync)
  useEventListener(window, 'popstate', sync)
  watch(route, refresh, { immediate: true })
  useIntervalFn(() => visible.value === 'visible' && refresh(), 4000)

  return { threads, state, route, refresh }
}
