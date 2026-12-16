// Reading pages from Payload (Nitro side). Same shape as ./posts.ts: published reads are
// cached stale-while-revalidate per normalised query, a publish clears them through the
// revalidate hook, drafts are never cached.
//
// While the CMS is down a cached page keeps being served: with `swr`, Nitro answers the
// stored copy at once and refreshes in the background, and a failed refresh is only
// logged (the stored entry is left as it was), so staleness never turns into an error.
// A server with no stored copy has nothing to serve and answers the 502 `fetchCms` throws.
import type { H3Event } from 'h3'
import type { ContentPage, ContentPageSummary } from '../../runtime/types'
import { cmsCacheKey, cmsQuery, CMS_CACHE_MAX_AGE, CMS_CACHE_NAME, CMS_CACHE_STALE_MAX_AGE, payloadAuthHeaders } from './cms'
import { cmsPageToContentPage, HOME_SLUG, type CmsPageDoc } from './map'
import { fetchCms, payloadConfig } from './posts'

/** More pages than this fail loudly instead of truncating the list. */
const LIST_LIMIT = 1000

const listQuery = (tenant: string) => cmsQuery('pages', tenant, { limit: String(LIST_LIMIT), sort: 'slug' })
const pageQuery = (tenant: string, slug: string) => cmsQuery('pages', tenant, { 'where[slug][equals]': slug, 'limit': '1' })

const cacheOptions = { name: CMS_CACHE_NAME, maxAge: CMS_CACHE_MAX_AGE, staleMaxAge: CMS_CACHE_STALE_MAX_AGE, swr: true }

const toSummary = ({ blocks: _blocks, appLayout: _layout, hero: _hero, seo: _seo, ...summary }: ContentPage): ContentPageSummary => summary

/** Published pages as summaries. */
export const cachedPageSummaries = defineCachedFunction(
  async (event: H3Event): Promise<ContentPageSummary[]> => {
    const { tenant, apiKey } = payloadConfig(event)
    const list = await fetchCms<CmsPageDoc>(event, listQuery(tenant), apiKey)
    if (list.hasNextPage) {
      throw createError({ statusCode: 500, statusMessage: `[cms] pages list truncated: ${list.docs.length} of ${list.totalDocs} at limit=${LIST_LIMIT}` })
    }
    return list.docs.map(doc => toSummary(cmsPageToContentPage(doc)))
  },
  { ...cacheOptions, getKey: (event: H3Event) => cmsCacheKey(listQuery(payloadConfig(event).tenant)) },
)

/** One published page by CMS slug, or null. */
export const cachedPage = defineCachedFunction(
  async (event: H3Event, slug: string): Promise<ContentPage | null> => {
    const { tenant, apiKey } = payloadConfig(event)
    const list = await fetchCms<CmsPageDoc>(event, pageQuery(tenant, slug), apiKey)
    return list.docs[0] ? cmsPageToContentPage(list.docs[0]) : null
  },
  { ...cacheOptions, getKey: (event: H3Event, slug: string) => cmsCacheKey(pageQuery(payloadConfig(event).tenant, slug)) },
)

/**
 * The published page at a site slug (`''` is the home page), or null. `home` is the
 * root, never `/home`. Only a path the list knows is fetched, so an unknown URL never
 * reaches the CMS (or grows the cache).
 */
export async function getPublishedPage(event: H3Event, slug: string): Promise<ContentPage | null> {
  if (slug === HOME_SLUG) return null
  const cmsSlug = slug || HOME_SLUG
  const path = slug ? `/${slug}` : '/'
  if (!(await cachedPageSummaries(event)).some(page => page.path === path)) return null
  return cachedPage(event, cmsSlug)
}

/** One page as a draft, by id: preview only, after its token was checked. Never cached. */
export async function draftPage(event: H3Event, id: string, slug?: string): Promise<ContentPage | null> {
  const { tenant, apiKey } = payloadConfig(event)
  const filters: Record<string, string> = { limit: '1', depth: '1', ...(slug ? { 'where[slug][equals]': slug } : {}) }
  const list = await fetchCms<CmsPageDoc>(event, cmsQuery('pages', tenant, filters, { draftId: id }), apiKey)
  return list.docs[0] ? cmsPageToContentPage(list.docs[0]) : null
}

/** `nuxt dev` only: a draft by slug, no token (the reader key still applies). */
export async function draftPageBySlug(event: H3Event, slug: string): Promise<ContentPage | null> {
  const { url, tenant, apiKey } = payloadConfig(event)
  const params = new URLSearchParams({ 'where[slug][equals]': slug || HOME_SLUG, 'where[tenant.slug][equals]': tenant, 'draft': 'true', 'limit': '1', 'depth': '0' })
  const list = await $fetch<{ docs: { id: number | string }[] }>(`/api/pages?${params}`, {
    baseURL: url,
    headers: payloadAuthHeaders(apiKey),
  }).catch(() => ({ docs: [] }))
  return list.docs[0] ? draftPage(event, String(list.docs[0].id), slug || HOME_SLUG) : null
}
