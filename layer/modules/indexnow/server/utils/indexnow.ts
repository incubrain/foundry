/**
 * IndexNow (product-validator-j9u.3) — pure helpers. Bing, Yandex, Seznam and
 * Naver read IndexNow; Google does not participate, so this complements, never
 * replaces, the sitemap.
 *
 * "Changed" is decided from the sitemap's own `lastmod` (which comes from
 * content `updated ?? date`): a URL is submitted when its lastmod falls inside
 * the lookback window and differs from what this instance last submitted.
 * Stateless deploys therefore resubmit at most the window's worth of pages —
 * an accepted, bounded repeat, not a flood.
 */

import type { SitemapEntry } from '../../../../shared/sitemap'

export { parseSitemap } from '../../../../shared/sitemap'
export type { SitemapEntry } from '../../../../shared/sitemap'

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow'
/** Served at the site root so the key's scope is the whole host. */
export const INDEXNOW_KEY_PATH = '/indexnow-key.txt'
/** IndexNow's own per-request ceiling. */
export const INDEXNOW_MAX_URLS = 10_000

/**
 * URLs worth submitting: lastmod within `lookbackDays` of `now`, and not
 * already submitted with the same lastmod (`previous` maps loc → lastmod).
 * Entries without lastmod are never submitted — no date, no claim of change.
 */
export function selectChangedUrls(
  entries: SitemapEntry[],
  options: { now: number, lookbackDays: number, previous?: Record<string, string> },
): SitemapEntry[] {
  const floor = options.now - options.lookbackDays * 86_400_000
  return entries.filter((entry) => {
    if (!entry.lastmod) return false
    const at = Date.parse(entry.lastmod)
    if (Number.isNaN(at) || at < floor) return false
    return options.previous?.[entry.loc] !== entry.lastmod
  }).slice(0, INDEXNOW_MAX_URLS)
}

export function indexNowPayload(siteUrl: string, key: string, urls: string[]) {
  const origin = new URL(siteUrl)
  return {
    host: origin.host,
    key,
    keyLocation: `${origin.origin}${INDEXNOW_KEY_PATH}`,
    urlList: urls,
  }
}
