// Reading posts from Payload (Nitro side: runtime config, cache, $fetch).
//
// Published reads are cached with stale-while-revalidate per normalised query (keys in
// ./cms.ts), stored already mapped, so a request only filters by `publishAt`. A publish
// clears them through the revalidate hook. Drafts are never cached and need the
// server-side reader key; only the preview methods read them, after a token check.
// Lifted from drewmacgibbon.com layers/payload/server/utils/cms-read.ts.
import type { H3Event } from 'h3'
import type { BlogPost, BlogPostSummary } from '../../../blog/runtime/types'
import {
  absolutizeMediaUrls,
  CMS_CACHE_MAX_AGE,
  CMS_CACHE_NAME,
  CMS_CACHE_STALE_MAX_AGE,
  cmsCacheKey,
  cmsQuery,
  payloadAuthHeaders,
  type CmsQuery,
} from './cms'
import { cmsPostToBlogPost, type CmsList, type CmsPostDoc } from './map'

/** Every post the list can hold; a longer blog fails loudly instead of truncating (G22). */
const LIST_LIMIT = 1000

export interface PayloadConfig { url: string, apiKey: string, tenant: string }

/** Runtime config for the source; a missing URL or tenant is a 500 naming the variable. */
export function payloadConfig(event: H3Event): PayloadConfig {
  const config = useRuntimeConfig(event).payload as PayloadConfig
  if (!config.url) throw createError({ statusCode: 500, statusMessage: '[content-source] payload: NUXT_PAYLOAD_URL is empty' })
  if (!config.tenant) throw createError({ statusCode: 500, statusMessage: '[content-source] payload: NUXT_PAYLOAD_TENANT is empty' })
  return config
}

const blogPrefix = (event: H3Event) =>
  (useRuntimeConfig(event).public.foundryBlog as { prefix: string }).prefix

export const toPost = (event: H3Event, doc: CmsPostDoc): BlogPost => cmsPostToBlogPost(doc, blogPrefix(event))

const toSummary = ({ body: _body, revisions: _rows, firstVersion: _first, ...post }: BlogPost): BlogPostSummary => post

export async function fetchCms<T = CmsPostDoc>(event: H3Event, query: CmsQuery, apiKey = ''): Promise<CmsList<T>> {
  const { url } = payloadConfig(event)
  const data = await $fetch<CmsList<T>>(`/api/${query.collection}?${query.params}`, {
    baseURL: url,
    headers: payloadAuthHeaders(apiKey),
  }).catch((error) => {
    throw createError({ statusCode: 502, statusMessage: `Payload ${query.collection} request failed: ${error.statusCode ?? ''} ${error.message}` })
  })
  return absolutizeMediaUrls(data, url)
}

const listQuery = (tenant: string) =>
  cmsQuery('posts', tenant, { limit: String(LIST_LIMIT), sort: '-publishedAt' })
const postQuery = (tenant: string, slug: string) =>
  cmsQuery('posts', tenant, { 'where[slug][equals]': slug, 'limit': '1' })

const cacheOptions = { name: CMS_CACHE_NAME, maxAge: CMS_CACHE_MAX_AGE, staleMaxAge: CMS_CACHE_STALE_MAX_AGE, swr: true }

/** Published posts as summaries, newest first (not yet filtered by `publishAt`). Read with the reader key, published only. */
export const cachedPostSummaries = defineCachedFunction(
  async (event: H3Event): Promise<BlogPostSummary[]> => {
    const { tenant, apiKey } = payloadConfig(event)
    const list = await fetchCms(event, listQuery(tenant), apiKey)
    if (list.hasNextPage) {
      throw createError({ statusCode: 500, statusMessage: `[cms] posts list truncated: ${list.docs.length} of ${list.totalDocs} at limit=${LIST_LIMIT}` })
    }
    return list.docs.map(doc => toSummary(toPost(event, doc)))
  },
  { ...cacheOptions, getKey: (event: H3Event) => cmsCacheKey(listQuery(payloadConfig(event).tenant)) },
)

/** One published post, or null. Read with the reader key, published only. */
export const cachedPost = defineCachedFunction(
  async (event: H3Event, slug: string): Promise<BlogPost | null> => {
    const { tenant, apiKey } = payloadConfig(event)
    const list = await fetchCms(event, postQuery(tenant, slug), apiKey)
    return list.docs[0] ? toPost(event, list.docs[0]) : null
  },
  { ...cacheOptions, getKey: (event: H3Event, slug: string) => cmsCacheKey(postQuery(payloadConfig(event).tenant, slug)) },
)

/** One post as a draft, by id and slug: preview only, after its token was checked. Never cached. */
export async function draftPost(event: H3Event, id: string, slug?: string): Promise<BlogPost | null> {
  const { tenant, apiKey } = payloadConfig(event)
  const filters: Record<string, string> = { limit: '1', depth: '1', ...(slug ? { 'where[slug][equals]': slug } : {}) }
  const list = await fetchCms(event, cmsQuery('posts', tenant, filters, { draftId: id }), apiKey)
  return list.docs[0] ? toPost(event, list.docs[0]) : null
}

/** `nuxt dev` only: a draft by slug, no token (the reader key still applies). */
export async function draftBySlug(event: H3Event, slug: string): Promise<BlogPost | null> {
  const { url, tenant, apiKey } = payloadConfig(event)
  const params = new URLSearchParams({ 'where[slug][equals]': slug, 'where[tenant.slug][equals]': tenant, 'draft': 'true', 'limit': '1', 'depth': '0' })
  const list = await $fetch<{ docs: { id: number | string }[] }>(`/api/posts?${params}`, {
    baseURL: url,
    headers: payloadAuthHeaders(apiKey),
  }).catch(() => ({ docs: [] }))
  return list.docs[0] ? draftPost(event, String(list.docs[0].id), slug) : null
}

/** Live preview: forward the admin's unsaved form state to Payload, which recomputes `content_html`. */
export async function livePostFromState(event: H3Event, id: string, body: unknown): Promise<BlogPost> {
  const { url, apiKey } = payloadConfig(event)
  const state = (body ?? {}) as Record<string, unknown>
  const doc = await $fetch<CmsPostDoc>(`/api/posts/${encodeURIComponent(id)}`, {
    baseURL: url,
    method: 'POST',
    // Payload's method override: a read that takes the form state as `data`.
    headers: { ...payloadAuthHeaders(apiKey), 'X-Payload-HTTP-Method-Override': 'GET' },
    body: { data: state.data, depth: state.depth, flattenLocales: state.flattenLocales, locale: state.locale },
  }).catch((error) => {
    throw createError({ statusCode: 502, statusMessage: `Payload live preview of posts/${id} failed: ${error.statusCode ?? ''} ${error.message}` })
  })
  return toPost(event, absolutizeMediaUrls(doc, url))
}
