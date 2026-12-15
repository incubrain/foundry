/**
 * Keep the server-rendered page when a JS chunk is missing on first load.
 *
 * Each deploy renames changed chunks. HTML rendered before a deploy can still be
 * loaded after it (edge caches, Googlebot rendering a page some time after crawling
 * it), and then its chunk is a 404. Nuxt would replace the complete page with
 * error.vue, titled "500 - Failed to fetch dynamically imported module", and Google
 * indexes that. For crawlers Nuxt skips error.vue, but still drops the failed
 * component's HTML and rewrites the head.
 *
 * Here the app stops taking over instead: HTML and head stay as the server sent them,
 * and links work as full page loads. There is no automatic reload: Googlebot clears
 * sessionStorage between loads, so a reload could loop (nuxt.config.ts removes Nuxt's
 * own for that reason). Chunks that fail on a later navigation are left to Nuxt, which
 * reloads at the new address.
 *
 * Returning a promise that never settles from a hook holds back the hooks behind it.
 * `order` puts these ahead of Nuxt's own: `app:error` (error page), `app:created`
 * (router retry, then mount) and `app:suspense:resolve` (head update).
 */
const CHUNK_ERROR = /dynamically imported module|importing a module script failed/i

export default defineNuxtPlugin({
  name: 'foundry:keep-server-page',
  order: -60,
  setup(nuxtApp) {
    // In dev a failed import is a bug to show, not a stale deploy.
    if (import.meta.dev) return

    const never = new Promise<void>(() => {})
    const root = () => document.getElementById('__nuxt')
    // Not `isHydrating`: that flips before the hooks of an earlier error have run.
    let firstLoad = true
    let chunkError: unknown
    let serverRoot: Node | undefined

    nuxtApp.hook('app:error', (error) => {
      if (!firstLoad || !nuxtApp.payload.serverRendered) return
      // One failed chunk causes more errors that do not mention it: hold those too.
      if (!chunkError) {
        if (!CHUNK_ERROR.test(String(error?.message))) return
        chunkError = error
        injectHead(nuxtApp).hooks?.hook('dom:beforeRender', (context) => {
          context.shouldRender = false
        })
        // Vue renders a failed component as nothing, so put the untouched copy back.
        // It goes on working on the old nodes, which are no longer in the document.
        if (serverRoot) root()?.replaceWith(serverRoot)
      }
      // Not before mount: for a crawler Nuxt's router waits here when the page's own
      // chunk is missing, and signal capture starts after it. `app:created` stops that.
      if (serverRoot) return never
    })

    nuxtApp.hook('app:created', () => {
      if (!chunkError) return
      // The page's own chunk fails before signal capture is listening: repeat it.
      nuxtApp.callHook('app:chunkError', { error: chunkError })
      return never
    })

    nuxtApp.hook('app:beforeMount', () => {
      if (nuxtApp.payload.serverRendered) serverRoot = root()?.cloneNode(true)
    })

    nuxtApp.hook('app:suspense:resolve', () => {
      if (chunkError) return never
      firstLoad = false
      serverRoot = undefined
    })
  },
})
