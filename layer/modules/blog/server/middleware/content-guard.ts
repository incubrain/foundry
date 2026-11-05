import type { H3Event } from 'h3'
import { createError, defineEventHandler } from 'h3'

// Nuxt Content serves EVERY blog row, drafts and scheduled posts included, from
// `/__nuxt_content/blog/sql_dump.txt` and `/__nuxt_content/blog/query`. Only the
// server needs them: `queryCollection(event, 'blog')` reaches both through an
// in-process `event.$fetch`, and blog pages in the browser read /api/_foundry/blog/*.
// So they answer 404 unless a request this middleware already saw made the call.
// (The dump is also kept out of the prerender output — see ../../index.ts.)

const SEEN = Symbol('foundry-blog-seen')
const BLOG_CONTENT = '/__nuxt_content/blog/'

/**
 * Was this request made in-process (`event.$fetch`) by a request that passed
 * through this middleware?
 *
 * Leans on a Nitro 2 internal: its local fetch hands the PARENT event's
 * `context` object to the sub-request as `req.__unenv__` (h3 `fetchWithEvent`
 * → node-mock-http `callNodeRequestHandler`). A request from outside has no
 * `__unenv__`, and a symbol key cannot be forged from a header, query or body.
 * If an upgrade changes this, it fails closed: blog pages stop rendering and
 * nothing leaks. `test/e2e/blog-liveness.e2e.spec.ts` pins both halves.
 */
function madeInProcess(event: H3Event): boolean {
  const parent = (event.node.req as unknown as { __unenv__?: Record<symbol, unknown> }).__unenv__
  return parent?.[SEEN] === true
}

/** The path the router dispatches on, widened: decoded, `//` collapsed, lower-cased. */
function routedPath(event: H3Event): string {
  const raw = event.path.split('?')[0]!
  let path = raw
  try {
    path = decodeURIComponent(raw)
  }
  catch {
    // h3 routes a malformed escape undecoded, and so do we.
  }
  return `${path.replace(/\/{2,}/g, '/').toLowerCase()}/`
}

export default defineEventHandler((event) => {
  if (routedPath(event).startsWith(BLOG_CONTENT) && !madeInProcess(event)) {
    throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  }
  // Every request, internal ones too: the query handler's integrity check
  // fetches sql_dump.txt in a nested in-process call.
  ;(event.context as Record<symbol, unknown>)[SEEN] = true
})
