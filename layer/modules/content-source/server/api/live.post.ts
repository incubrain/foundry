import { createError, defineEventHandler, getQuery, getRouterParam, readBody, setHeader } from 'h3'
import source from '#foundry/content-source'

// POST /api/_foundry/content/live/:collection/:id — live preview: a CMS admin frame posts
// its unsaved form state and gets the post as it would render. The source authenticates.
export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'private, no-store')
  setHeader(event, 'x-robots-tag', 'noindex, nofollow')
  if (getRouterParam(event, 'collection') !== 'posts' || !source.livePost) {
    throw createError({ statusCode: 404, statusMessage: 'Live preview not found' })
  }
  return source.livePost(event, getRouterParam(event, 'id') ?? '', getQuery(event), await readBody(event))
})
