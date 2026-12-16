import type { Collections } from '@nuxt/content'
import { defineEventHandler, getQuery, createError } from 'h3'
import { queryCollection } from '@nuxt/content/server'
import { findSourcePage, sourcePagesOn } from '../../../../modules/content-source/server/utils/pages'
import { findLivePost } from '../../../../modules/blog/server/utils/posts'

// GET /api/_foundry/content/page?collection=pages&path=/foo
// Single content-query boundary for SSR. We sit on the public
// `@nuxt/content/server` API; pages should call this via useFetch.
export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  if (typeof q.collection !== 'string' || typeof q.path !== 'string' || !q.collection || !q.path) {
    throw createError({ statusCode: 400, statusMessage: 'collection and path required' })
  }
  // With the blog module on, its posts are scheduled: a draft or not-yet-due post
  // answers exactly like a missing one. Checked on the row, so no URL spelling
  // gets around it. A site's own `blog` collection without the module is untouched.
  if (q.collection === 'blog' && useRuntimeConfig(event).public.foundryBlog) return findLivePost(event, q.path)
  // `foundry.content.pages`: the content source first, the local Markdown collection when
  // the source has no such page (so a site moves page by page). A source that is down
  // still lets Markdown pages through; only a path nobody holds answers the error.
  if (q.collection === 'pages' && sourcePagesOn(event)) {
    let failure: unknown
    try {
      const doc = await findSourcePage(event, q.path)
      if (doc) return doc
    }
    catch (error) {
      failure = error
    }
    const local = await queryCollection(event, 'pages' as keyof Collections).path(q.path).first()
    if (local) return local
    if (failure) throw failure
    return null
  }
  // The query param is a string; queryCollection wants a typed Collections
  // key. Trust the caller (Foundry's own catch-all is the only consumer).
  return queryCollection(event, q.collection as keyof Collections)
    .path(q.path)
    .first()
})
