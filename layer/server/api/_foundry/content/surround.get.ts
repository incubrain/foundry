import type { PageCollections } from '@nuxt/content'
import { defineEventHandler, getQuery, createError } from 'h3'
import { queryCollectionItemSurroundings } from '@nuxt/content/server'
import { findLivePost, hiddenPostPaths } from '../../../../modules/blog/server/utils/posts'

// GET /api/_foundry/content/surround?collection=pages&path=/foo&fields=title,description,label
export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  if (typeof q.collection !== 'string' || typeof q.path !== 'string' || !q.collection || !q.path) {
    throw createError({ statusCode: 400, statusMessage: 'collection and path required' })
  }
  // `fields` is a Nuxt Content branded literal-union; cast through unknown
  // since we accept arbitrary strings from the query param.
  type FieldList = NonNullable<Parameters<typeof queryCollectionItemSurroundings>[3]>['fields']
  const fields = typeof q.fields === 'string' ? (q.fields.split(',') as unknown as FieldList) : undefined
  const surround = queryCollectionItemSurroundings(
    event,
    q.collection as keyof PageCollections,
    q.path,
    fields ? { fields } : undefined,
  )
  // With the blog module on, its posts are scheduled: a hidden (or missing) post
  // has no neighbours, and hidden posts are dropped before neighbours are picked,
  // so prev/next only ever name live posts. Without the module, nothing changes.
  if (q.collection === 'blog' && useRuntimeConfig(event).public.foundryBlog) {
    if (!(await findLivePost(event, q.path))) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
    const hidden = [...await hiddenPostPaths(event)]
    if (hidden.length) surround.where('path', 'NOT IN', hidden)
  }
  return surround
})
