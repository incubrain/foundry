import { createError, defineEventHandler, getQuery, setHeader } from 'h3'
import source from '#foundry/content-source'
import siteComponents from '#foundry/content-components'
import { pageToDoc } from '../../runtime/server/blocks'

// GET /api/_foundry/content/preview?collection=posts&slug=…&<the source's token params>
// One post or page as a draft, for the secret preview link. The source checks the token itself.
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  setHeader(event, 'cache-control', 'private, no-store')
  setHeader(event, 'x-robots-tag', 'noindex, nofollow')
  if (query.collection === 'pages' && typeof query.slug === 'string' && source.previewPage) {
    const page = await source.previewPage(event, query.slug, query)
    if (!page) throw createError({ statusCode: 404, statusMessage: 'Preview not found' })
    return pageToDoc(page, siteComponents)
  }
  if (query.collection !== 'posts' || typeof query.slug !== 'string' || !source.previewPost) {
    throw createError({ statusCode: 404, statusMessage: 'Preview not found' })
  }
  const post = await source.previewPost(event, query.slug, query)
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Preview not found' })
  return post
})
