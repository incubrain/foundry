// The Payload content source: published posts from the CMS REST API, drafts only behind a
// CMS-signed preview token, cache cleared by the CMS publish hook. Lifted from
// drewmacgibbon.com layers/payload (server/api/cms/{preview,live,revalidate}).
import type { H3Event } from 'h3'
import { defineContentSource } from '../../runtime/types'
import {
  CMS_CACHE_BASE,
  cmsCachePrefixes,
  cmsPreviewRefusal,
  CMS_PUBLISHABLE,
  isCmsPublishable,
  previewTokenFrom,
  safeEqual,
} from './cms'
import { cachedPageSummaries, draftPage, draftPageBySlug, getPublishedPage } from './pages'
import { cachedPost, cachedPostSummaries, draftBySlug, draftPost, livePostFromState, payloadConfig } from './posts'

const revalidateSecret = (event: H3Event) => String(useRuntimeConfig(event).revalidateSecret ?? '')
const str = (v: unknown) => (typeof v === 'string' ? v : undefined)

/** The preview-token check `previewPost` and `previewPage` share. `nuxt dev` may skip it, with a slug only. */
async function checkPreviewToken(event: H3Event, collection: 'posts' | 'pages', query: Record<string, unknown>, slug: string) {
  const token = previewTokenFrom(query)
  if (!import.meta.dev || token.sig || !slug) {
    const refusal = await cmsPreviewRefusal(revalidateSecret(event), collection, token)
    if (refusal) {
      console.warn(`[foundry-content] ${collection} draft read refused: ${refusal}`)
      throw createError({ statusCode: 403, statusMessage: 'Draft read refused' })
    }
  }
  return token
}

export default defineContentSource({
  name: 'payload',

  listPosts: event => cachedPostSummaries(event),

  getPost: (event, slug) => cachedPost(event, slug),

  // Token checked by `cmsPreviewRefusal`; `nuxt dev` may skip it to read a draft by slug.
  async previewPost(event, slug, query) {
    payloadConfig(event)
    const token = await checkPreviewToken(event, 'posts', query, slug)
    if (token.pid) return draftPost(event, token.pid, slug || undefined)
    return import.meta.dev && slug ? draftBySlug(event, slug) : null
  },

  getPage: (event, slug) => getPublishedPage(event, slug),

  listPages: event => cachedPageSummaries(event),

  // Same token rules as `previewPost`; the CMS signs `pages/<id>`.
  async previewPage(event, slug, query) {
    payloadConfig(event)
    const token = await checkPreviewToken(event, 'pages', query, slug)
    if (token.pid) return draftPage(event, token.pid, slug || undefined)
    return import.meta.dev ? draftPageBySlug(event, slug) : null
  },

  async livePost(event, id, query, body) {
    payloadConfig(event)
    const refusal = await cmsPreviewRefusal(revalidateSecret(event), 'posts', { pid: id, exp: str(query.exp), sig: str(query.sig) })
    if (refusal) {
      console.warn(`[foundry-content] live preview refused: ${refusal}`)
      throw createError({ statusCode: 403, statusMessage: 'Live preview refused' })
    }
    return livePostFromState(event, id, body)
  },

  // POST body { collection, slug, tenant }, header x-revalidate-secret.
  async revalidate(event) {
    const secret = revalidateSecret(event)
    if (!secret) throw createError({ statusCode: 503, statusMessage: 'Revalidation is not configured (NUXT_REVALIDATE_SECRET)' })
    if (!safeEqual(getHeader(event, 'x-revalidate-secret') ?? '', secret)) {
      throw createError({ statusCode: 401, statusMessage: 'Invalid x-revalidate-secret' })
    }
    const { tenant: ours } = payloadConfig(event)
    const body = await readBody<{ collection?: unknown, slug?: unknown, tenant?: unknown }>(event)
    const { collection, slug, tenant } = body ?? {}
    if (tenant !== ours) {
      // Another tenant's publish: nothing of ours is affected.
      return { revalidated: false, keys: [], reason: `tenant "${String(tenant)}" is not "${ours}"` }
    }
    if (!isCmsPublishable(collection) || typeof slug !== 'string' || !slug) {
      // A collection this source does not read: nothing cached here.
      return { revalidated: false, keys: [], reason: `this site reads ${CMS_PUBLISHABLE.join('|')} only; got ${JSON.stringify(body)}` }
    }
    const storage = useStorage('cache')
    const prefixes = cmsCachePrefixes(collection, slug)
    const keys = (await storage.getKeys(CMS_CACHE_BASE)).filter(key => prefixes.some(prefix => key.startsWith(prefix)))
    await Promise.all(keys.map(key => storage.removeItem(key)))
    return { revalidated: true, keys }
  },
})
