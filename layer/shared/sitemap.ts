/**
 * Sitemap helpers shared by the content config, the IndexNow ping and the
 * launch check.
 */

export interface SitemapEntry {
  loc: string
  lastmod?: string
}

const tag = (block: string, name: string) =>
  new RegExp(`<${name}>\\s*(?:<!\\[CDATA\\[)?([^<\\]]*)`, 'i').exec(block)?.[1]?.trim()

/** `<url>` entries of a urlset, or the child `<sitemap>` locs of an index. */
export function parseSitemap(xml: string): { urls: SitemapEntry[], sitemaps: string[] } {
  const urls = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/gi)].flatMap(([, block]): SitemapEntry[] => {
    const loc = tag(block!, 'loc')
    const lastmod = tag(block!, 'lastmod')
    return loc ? [lastmod ? { loc, lastmod } : { loc }] : []
  })
  const sitemaps = [...xml.matchAll(/<sitemap>([\s\S]*?)<\/sitemap>/gi)]
    .map(([, block]) => tag(block!, 'loc'))
    .filter((loc): loc is string => !!loc)
  return { urls, sitemaps }
}

/**
 * Sitemap `lastmod` from content dates (product-validator-j9u.3).
 *
 * Passed as `onUrl` to `defineSitemapSchema()` in `content.config.ts`.
 * @nuxtjs/sitemap serialises `onUrl` with `Function.prototype.toString()` into
 * a Nitro virtual module, so this function must stay self-contained: no
 * imports, no closures, no helpers from outside its own body.
 *
 * `updated` (last substantive edit) wins over `date` (first publication). With
 * neither, any lastmod is removed rather than left to a default — a missing
 * lastmod is honest, a build-time one tells crawlers every page changed on
 * every deploy.
 */
export function applyContentLastmod(
  url: { lastmod?: string | Date } & Record<string, unknown>,
  entry: { updated?: string | Date | null, date?: string | Date | null } & Record<string, unknown>,
): void {
  const value = entry.updated || entry.date
  const parsed = value ? new Date(value) : undefined
  if (parsed && !Number.isNaN(parsed.getTime())) {
    url.lastmod = parsed.toISOString().slice(0, 10)
    return
  }
  delete url.lastmod
}
