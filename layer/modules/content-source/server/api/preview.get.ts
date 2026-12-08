import { createError, defineEventHandler, getQuery, setHeader } from 'h3'
import source from '#foundry/content-source'

// GET /api/_foundry/content/preview?collection=posts&slug=…&<the source's token params>
// One post as a draft, for the secret preview link. The source checks the token itself.
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  setHeader(event, 'cache-control', 'private, no-store')
  setHeader(event, 'x-robots-tag', 'noindex, nofollow')
  if (query.collection !== 'posts' || typeof query.slug !== 'string' || !source.previewPost) {
    throw createError({ statusCode: 404, statusMessage: 'Preview not found' })
  }
  const post = await source.previewPost(event, query.slug, query)
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Preview not found' })
  return post
})
