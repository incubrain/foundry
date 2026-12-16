// The payload source's writer (epic product-validator-0bj, 0bj.1 + 0bj.2): foundry-blog sends
// drafts, publishes and schedules through the CMS writer API (payload-cms docs/writer-api.md).
// Plain ESM with no Nuxt imports, so the CLI and the MCP server load it directly.
//
// Environment, never a tracked file:
//   FOUNDRY_CMS_URL     CMS address (falls back to NUXT_PAYLOAD_URL, the read side's)
//   FOUNDRY_CMS_KEY     a tenant's `agent` key (draft-only) or `publisher` key (draft + publish)
//   FOUNDRY_CMS_TENANT  optional tenant slug, for a key with more than one tenant
// The key is not NUXT_-prefixed, so it never reaches the site's runtime config.
import { BlogError } from '../../../blog/core/errors.mjs'

const TIMEOUT_MS = 15_000
const REFUSALS = new Set(['invalid', 'no-post', 'record-dirty', 'unauthorized'])

/** The key travels in a header: https, or http to this machine only. */
function isSafeOrigin(base) {
  try {
    const url = new URL(base)
    return url.protocol === 'https:' || (url.protocol === 'http:' && /^(?:localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/.test(url.hostname))
  }
  catch {
    return false
  }
}

/**
 * @param {Record<string, string | undefined>} env usually process.env
 * @param {{ fetch?: typeof fetch }} [deps] injectable fetch (tests)
 */
export function createWriter(env = process.env, deps = {}) {
  const doFetch = deps.fetch ?? globalThis.fetch
  const base = (env.FOUNDRY_CMS_URL || env.NUXT_PAYLOAD_URL || '').replace(/\/+$/, '')
  const key = env.FOUNDRY_CMS_KEY || ''
  const tenant = env.FOUNDRY_CMS_TENANT || undefined

  async function call(method, path, body) {
    if (!base) throw new BlogError('unreachable', 'FOUNDRY_CMS_URL (or NUXT_PAYLOAD_URL) is unset: no CMS to write to')
    if (!key) throw new BlogError('unauthorized', 'FOUNDRY_CMS_KEY is unset: the payload source needs a tenant agent or publisher key')
    if (!isSafeOrigin(base)) throw new BlogError('invalid', `refusing to send the CMS key over plain http to ${base}: use https (http is allowed for localhost only)`)
    let res
    try {
      res = await doFetch(`${base}/api/posts/writer/${path}`, {
        method,
        headers: { authorization: `users API-Key ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
        body: body ? JSON.stringify(tenant ? { ...body, tenant } : body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    }
    catch (err) {
      throw new BlogError('unreachable', `CMS ${base} did not answer: ${err?.message ?? err}`)
    }
    // A non-JSON answer (a proxy's HTML error page) leaves json null: reported as unreachable below.
    const json = await res.json().catch(() => null)
    if (res.ok && json?.ok) return { ...json, publishAt: json.publishedAt ?? null }
    if (json && REFUSALS.has(json.error)) throw new BlogError(json.error, json.message ?? json.error, { status: res.status })
    throw new BlogError('unreachable', `CMS ${base} answered ${res.status} to ${method} ${path}${json?.message ? `: ${json.message}` : ''}`, { status: res.status })
  }

  const at = value => (value == null ? undefined : value)

  return {
    name: 'payload',
    /** Save a draft by slug (never publishes). Fields as foundry-blog's `upsert` input; `draft: false` is refused here, call publish. */
    async upsert(input, { baseVersion } = {}) {
      const { draft, ...post } = input ?? {}
      if (draft === false) throw new BlogError('invalid', 'the payload source saves drafts only: call publish (or schedule) after the send')
      return call('POST', 'draft', baseVersion ? { ...post, baseVersion } : post)
    },
    /** Publish now, or at `at` (ISO) when it is in the future. Publisher key only. */
    publish(slug, { at: when, baseVersion } = {}) {
      return call('POST', 'publish', { slug, ...(at(when) ? { at: when } : {}), ...(baseVersion ? { baseVersion } : {}) })
    },
    /** foundry-blog's `schedule <slug> --at <iso>`: publish at a time; calling again moves it. */
    async schedule(slug, when, opts = {}) {
      if (!when) throw new BlogError('invalid', 'schedule needs --at <iso>')
      return this.publish(slug, { ...opts, at: when })
    },
    /** Cancel any schedule, then take the post down now (or at `at`). Publisher key only. */
    unpublish(slug, { at: when } = {}) {
      return call('POST', 'unpublish', { slug, ...(at(when) ? { at: when } : {}) })
    },
    /** State, version and a fresh secret preview link. */
    status(slug) {
      const q = new URLSearchParams({ slug, ...(tenant ? { tenant } : {}) })
      return call('GET', `status?${q}`)
    },
    /** foundry-blog `get`: the status. The CMS keeps rich text, not the Markdown sent, so there is no body. */
    get(slug) {
      return this.status(slug)
    },
    /** foundry-blog `list`: every post of the tenant, drafts included, newest first, without preview links. */
    async list() {
      const out = await call('GET', `list${tenant ? `?${new URLSearchParams({ tenant })}` : ''}`)
      return { ...out, posts: out.posts.map(p => ({ ...p, publishAt: p.publishedAt ?? null })) }
    },
  }
}
