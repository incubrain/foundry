import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * Installs `globalThis.AsyncLocalStorage` at Nitro startup, before any request.
 *
 * Upstream bug (@nuxt/nitro-server 4.5.2): with `experimental.asyncContext`
 * (set in `nuxt.config.ts`), the page renderer installs this global when its
 * lazy chunk loads, but the eagerly mounted `/__nuxt_island/**` handler renders
 * through `getSSRRenderer()` without it. If an island request (or a signed
 * `/_og/d/…` image, which renders through one) is the first request after boot,
 * Nitro's bundled unctx creates the `nuxt-app` context without ALS and caches
 * it, so every later SSR page 500s (`NUXT_E1001`) until restart, while
 * `/api/_health` stays 200. Same guard and import as the renderer's, so this
 * adds nothing the renderer would not have loaded anyway.
 *
 * Remove once Nuxt installs ALS in the island handler too.
 */
export default defineNitroPlugin(() => {
  if (!('AsyncLocalStorage' in globalThis)) {
    (globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage = AsyncLocalStorage
  }
})
