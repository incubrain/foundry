import type { PageCollections } from '@nuxt/content'
import { defineEventHandler, getQuery, createError } from 'h3'
import { queryCollectionItemSurroundings } from '@nuxt/content/server'
import { findSourcePage, sourcePagesOn } from '../../../../modules/content-source/server/utils/pages'
import { queryLivePosts } from '../../../../modules/blog/server/utils/posts'

// GET /api/_foundry/content/surround?collection=pages&path=/foo&fields=title,description,label
export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  if (typeof q.collection !== 'string' || typeof q.path !== 'string' || !q.collection || !q.path) {
    throw createError({ statusCode: 400, statusMessage: 'collection and path required' })
  }
  // With the blog module on, posts come from the content source, not a Nuxt Content
  // collection: neighbours are picked among the live posts (oldest first), so prev/next
  // only ever name live posts, and a hidden or missing post has none.
  if (q.collection === 'blog' && useRuntimeConfig(event).public.foundryBlog) {
    const list = (await queryLivePosts(event)).reverse()
    const i = list.findIndex(post => post.path === q.path)
    if (i < 0) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
    return [list[i - 1] ?? null, list[i + 1] ?? null]
  }
  // A page served by the content source has no neighbours.
  if (q.collection === 'pages' && sourcePagesOn(event) && await findSourcePage(event, q.path).catch(() => null)) return [null, null]
  // `fields` is a Nuxt Content branded literal-union; cast through unknown
  // since we accept arbitrary strings from the query param.
  type FieldList = NonNullable<Parameters<typeof queryCollectionItemSurroundings>[3]>['fields']
  const fields = typeof q.fields === 'string' ? (q.fields.split(',') as unknown as FieldList) : undefined
  return queryCollectionItemSurroundings(
    event,
    q.collection as keyof PageCollections,
    q.path,
    fields ? { fields } : undefined,
  )
})
