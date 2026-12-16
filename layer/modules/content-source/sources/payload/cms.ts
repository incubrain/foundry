// How Foundry talks to Payload: the query it sends, the auth header, the cache keys and
// the preview token. Pure (no Nitro auto-imports), so it unit-tests in plain vitest.
// Lifted from drewmacgibbon.com layers/payload/server/utils/cms.ts (itself AstronEra's),
// with `thoughts` dropped and `pages` added. The cached reads (./posts.ts) and the
// revalidate hook both build keys here, so they never disagree.

/** Collections this source reads. Both have drafts (`_status`). */
export type CmsPublishable = 'posts' | 'pages'

/**
 * Any collection the publish hook may name. A site can cache its own CMS reads beside this
 * source's (drewmacgibbon.com's thoughts) and the CMS has one hook per tenant, so the hook
 * clears those too. Word characters only: nitro strips the rest from cache keys.
 */
export const isCmsCollection = (x: unknown): x is string => typeof x === 'string' && /^\w+$/.test(x)

/** Published content is pushed (revalidate), so the TTL is only a backstop. */
export const CMS_CACHE_MAX_AGE = 60 * 60
export const CMS_CACHE_STALE_MAX_AGE = 60 * 60 * 24
export const CMS_CACHE_NAME = 'cms'
/** Where nitro stores defineCachedFunction entries, relative to `cache:`. */
export const CMS_CACHE_BASE = `nitro:functions:${CMS_CACHE_NAME}`

export interface CmsQuery {
  collection: CmsPublishable
  /** Upstream query, tenant and status injected, keys sorted (stable). */
  params: URLSearchParams
}

/**
 * A Payload REST query for this tenant. Published only unless `draftId` is given:
 * then exactly that doc, as a draft (the caller has checked a preview token).
 */
export function cmsQuery(
  collection: CmsPublishable,
  tenant: string,
  filters: Record<string, string>,
  { draftId }: { draftId?: string } = {},
): CmsQuery {
  const entries: [string, string][] = Object.entries(filters)
    .filter(([key]) => !/^where\[(?:tenant|_status|id)\b/.test(key) && key !== 'draft')
  entries.push(['where[tenant.slug][equals]', tenant])
  if (!entries.some(([key]) => key === 'depth')) entries.push(['depth', '1'])
  if (draftId) entries.push(['draft', 'true'], ['where[id][equals]', draftId])
  else entries.push(['where[_status][equals]', 'published'])
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return { collection, params: new URLSearchParams(entries) }
}

/** Payload API-key auth (`<auth collection> API-Key <key>`); none if unset. */
export function payloadAuthHeaders(apiKey: string): Record<string, string> {
  return apiKey ? { Authorization: `users API-Key ${apiKey}` } : {}
}

// nitro strips every non-word char from custom keys, so keys use only \w.
const token = (s: string) => s.replace(/\W/g, '_')

/** FNV-1a, 32-bit: small, dependency-free, runtime-agnostic. */
function fnv1a(s: string): string {
  let h = 0x811C9DC5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

const docToken = (slug: string | null) => (slug ? `s_${token(slug)}` : 'list')

/** `<collection>__s_<slug>__<hash>` for single docs, `<collection>__list__<hash>` otherwise. */
export function cmsCacheKey({ collection, params }: CmsQuery): string {
  return `${collection}__${docToken(params.get('where[slug][equals]'))}__${fnv1a(params.toString())}`
}

/** Key prefixes a publish of collection/slug must clear: the doc and its lists. */
export function cmsCachePrefixes(collection: string, slug: string): string[] {
  return [`${CMS_CACHE_BASE}:${collection}__${docToken(slug)}__`, `${CMS_CACHE_BASE}:${collection}__list__`]
}

/**
 * A media `url` may be relative to Payload. Prefix the CMS URL to any media `url`
 * starting with `/`; absolute URLs pass through. Media docs are recognised by
 * `url` + `filename` + `mimeType`, so other strings are never touched. Mutates in place.
 */
export function absolutizeMediaUrls<T>(data: T, payloadUrl: string): T {
  const base = payloadUrl.replace(/\/+$/, '')
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(walk)
    if (!value || typeof value !== 'object') return
    const node = value as Record<string, unknown>
    if (typeof node.url === 'string' && node.url.startsWith('/')
      && typeof node.filename === 'string' && typeof node.mimeType === 'string') {
      node.url = `${base}${node.url}`
    }
    Object.values(node).forEach(walk)
  }
  walk(data)
  return data
}

/** Constant-time string compare (no node:crypto, so it also runs on workerd). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/**
 * Preview auth (contract gap G12). The CMS signs each preview URL server-side:
 *   sig = hex(HMAC-SHA256(<tenant secret>, `preview:v1:<collection>:<id>:<exp>`))
 * with `exp` in unix seconds. The site holds the same secret as NUXT_REVALIDATE_SECRET.
 * A valid token lets this one doc be read as a draft, with the server-side reader key,
 * until it expires. `cmsPreviewRefusal` is the only place the token is checked.
 */
export const CMS_PREVIEW_MAX_TTL = 60 * 60 * 24 * 2

export async function signCmsPreview(secret: string, collection: string, id: string, exp: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`preview:v1:${collection}:${id}:${exp}`))
  return [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export interface CmsPreviewToken { pid: string, exp: string, sig: string }

/** Why a preview token is refused, or null when it is valid for collection/id. */
export async function cmsPreviewRefusal(secret: string, collection: string, token: Partial<CmsPreviewToken>): Promise<string | null> {
  if (!secret) return 'preview is not configured (NUXT_REVALIDATE_SECRET)'
  const { pid, exp, sig } = token
  if (!pid || !exp || !sig) return 'missing preview token'
  if (!/^\d{1,12}$/.test(exp) || !/^\w{1,64}$/.test(pid)) return 'malformed preview token'
  const now = Math.floor(Date.now() / 1000)
  const expires = Number(exp)
  if (expires < now) return 'preview token expired'
  if (expires > now + CMS_PREVIEW_MAX_TTL) return 'preview token outlives the allowed window'
  return safeEqual(await signCmsPreview(secret, collection, pid, expires), sig) ? null : 'invalid preview token'
}

/** `?pid&exp&sig` as strings (anything else reads as missing). */
export function previewTokenFrom(query: Record<string, unknown>): Partial<CmsPreviewToken> {
  const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
  return { pid: str(query.pid), exp: str(query.exp), sig: str(query.sig) }
}
