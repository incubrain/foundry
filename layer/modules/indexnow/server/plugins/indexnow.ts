import { appendSignal } from '../../../events/server/utils/signal-buffer'
import { INDEXNOW_ENDPOINT, indexNowPayload, parseSitemap, selectChangedUrls } from '../utils/indexnow'
import type { SitemapEntry } from '../utils/indexnow'

interface IndexNowRuntime {
  key?: string
  siteUrl?: string
  lookbackDays?: number
  endpoint?: string
}

/** Let the server finish booting (content DB, sitemap sources) first. */
const STARTUP_DELAY_MS = 10_000
const STATE_KEY = 'indexnow:submitted'

/**
 * Ping IndexNow once per deploy (product-validator-j9u.3): on the first boot
 * of a production server, read this site's own sitemap, pick the URLs whose
 * content-derived lastmod changed, and submit them. Opt-in — a no-op without
 * `indexNow.key` / `NUXT_INDEX_NOW_KEY`. The outcome lands on the signal
 * stream (`indexnow.submitted` / `indexnow.failed`), never on a visitor.
 */
export default defineNitroPlugin((nitroApp) => {
  if (import.meta.dev || import.meta.prerender) return
  const config = useRuntimeConfig().indexNow as IndexNowRuntime | undefined
  if (!config?.key || !config.siteUrl) return
  const { key, siteUrl } = config

  const readSitemap = async (path: string): Promise<SitemapEntry[]> => {
    const xml = await (await nitroApp.localFetch(path)).text()
    const { urls, sitemaps } = parseSitemap(xml)
    const children = await Promise.all(sitemaps.map(loc => readSitemap(new URL(loc).pathname)))
    return [...urls, ...children.flat()]
  }

  const run = async () => {
    const storage = useStorage('signals')
    const previous = (await storage.getItem<Record<string, string>>(STATE_KEY)) ?? {}
    const changed = selectChangedUrls(await readSitemap('/sitemap.xml'), {
      now: Date.now(),
      lookbackDays: config.lookbackDays ?? 7,
      previous,
    })
    if (!changed.length) return
    const response = await fetch(config.endpoint || INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify(indexNowPayload(siteUrl, key, changed.map(entry => entry.loc))),
    })
    if (!response.ok) throw new Error(`IndexNow responded ${response.status}`)
    await storage.setItem(STATE_KEY, { ...previous, ...Object.fromEntries(changed.map(e => [e.loc, e.lastmod!])) })
    await appendSignal({ kind: 'event', name: 'indexnow.submitted', data: { count: changed.length } })
  }

  setTimeout(() => {
    run().catch(error => appendSignal({
      kind: 'log',
      severity: 'warning',
      name: 'indexnow.failed',
      data: { message: String(error instanceof Error ? error.message : error).slice(0, 256) },
    }).catch(() => {}))
  }, STARTUP_DELAY_MS).unref?.()
})
