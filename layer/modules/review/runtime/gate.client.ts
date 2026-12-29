// The review gate — the only review code a normal page load runs.
// No `?polaris_review=rv_…` token (or stored one): return, nothing fetched, no overlay chunk requested.
import { KEY, reviewSince, reviewToken, SINCE } from './token'

export default defineNuxtPlugin((nuxtApp) => {
  const url = new URL(location.href)
  const token = reviewToken(url)
  if (!token) return
  const since = reviewSince(url)
  const { origin } = useRuntimeConfig().public.review as { origin: string }
  nuxtApp.hook('app:mounted', async () => {
    const ok = await fetch(`${origin}/api/site-review/hello`, { headers: { 'x-site-review-token': token } }).then(r => r.ok, () => false)
    if (!ok) return sessionStorage.removeItem(KEY)
    sessionStorage.setItem(KEY, token)
    if (url.searchParams.has(KEY)) {
      url.searchParams.delete(KEY)
      url.searchParams.delete(SINCE)
      history.replaceState(history.state, '', url)
    }
    const { mountReview } = await import('./overlay/mount')
    mountReview(token, nuxtApp, since)
  })
})
