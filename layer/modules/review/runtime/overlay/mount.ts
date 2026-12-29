// One Shadow DOM host on <html> (not <body>: a transformed body would break `position: fixed`), Polaris-branded.
import { createApp } from 'vue'
import { makeApi } from './api'
import { startLogs } from './logs'
import ReviewRoot from './ReviewRoot.vue'
import css from './overlay.css?inline'
import type { ReviewCtx } from './types'
import type { NuxtApp } from '#app'

export function mountReview(token: string, nuxtApp: NuxtApp, since: string | null = null) {
  const { origin, root } = nuxtApp.$config.public.review as { origin: string, root?: string }
  const ctx = { token, origin, root: root || undefined, since, nuxtApp } as ReviewCtx
  if (document.getElementById('polaris-review')) return
  const host = document.createElement('div')
  host.id = 'polaris-review'
  document.documentElement.append(host)
  const shadow = host.attachShadow({ mode: 'open' })
  const style = Object.assign(document.createElement('style'), { textContent: css })
  const mount = Object.assign(document.createElement('div'), { className: 'pr' })
  shadow.append(style, mount)
  createApp(ReviewRoot, { ctx, host }).mount(mount)
  startLogs(makeApi(ctx), origin, fn => nuxtApp.hook('page:finish', fn))
}
