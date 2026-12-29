// The site's threads and its sitting from Polaris, kept fresh on ONE visible-only poll
// (an agent may mark a fix while the page is open). A poll Polaris does not answer changes nothing.
import { ref } from 'vue'
import { useDocumentVisibility, useEventListener, useIntervalFn } from '@vueuse/core'
import type { ReviewCtx, Thread } from './types'
import type { ReviewApi } from './api'
import type { SiteState } from './sitting'

export function useThreads(api: ReviewApi, ctx: ReviewCtx) {
  const all = ref<Thread[]>([])
  const state = ref<SiteState | null>(null)
  const route = ref(location.pathname)
  const visible = useDocumentVisibility()

  async function refresh() {
    const [next, sitting] = await Promise.all([api.threads(), api.state()])
    if (sitting) state.value = sitting
    if (next) all.value = next.filter(t => t.root.status !== 'removed')
  }
  const sync = () => {
    route.value = location.pathname
  }
  ctx.nuxtApp.hook('page:finish', sync)
  useEventListener(window, 'popstate', sync)
  useIntervalFn(() => visible.value === 'visible' && refresh(), 4000)

  return { all, state, route, refresh }
}
