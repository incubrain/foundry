import { createError, defineEventHandler } from 'h3'
import source from '#foundry/content-source'

// POST /api/cms/revalidate — the CMS publish hook. The source authenticates the call.
export default defineEventHandler(async (event) => {
  if (!source.revalidate) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  return source.revalidate(event)
})
