// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { blogContentApp } from './helpers/blog-content-app'

vi.mock('@nuxt/content/server', async () => (await import('./helpers/blog-content-app')).fakeContentServer)
vi.mock('@nuxt/content/runtime', () => ({ decompressTree: (body: unknown) => body }))
vi.mock('@nuxtjs/mdc/runtime', () => ({ stringifyMarkdown: async (body: unknown) => String(body) }))
const runtime = vi.hoisted(() => ({ public: {} as { foundryBlog?: { prefix: string } } }))
mockNuxtImport('useRuntimeConfig', () => () => runtime)

// The content API applies blog liveness only when the blog module is on (it sets
// `runtimeConfig.public.foundryBlog`). A site with its own `blog` collection and no
// Foundry blog has no `publishAt` to schedule by, so its rows come back as stored.
let get: Awaited<ReturnType<typeof blogContentApp>>
beforeAll(async () => {
  get = await blogContentApp()
})

describe('content API: blog liveness follows the blog module', () => {
  it('module off: page returns any row of a `blog` collection, publishAt or not', async () => {
    runtime.public.foundryBlog = undefined
    for (const [slug, marker] of [['missing-publishat', 'MISSING'], ['scheduled-post', 'SCHEDULED'], ['draft-post', 'DRAFT']]) {
      const res = await get(`/api/_foundry/content/page?collection=blog&path=/blog/${slug}`)
      expect(res.status).toBe(200)
      expect(res.body).toContain(`SECRET-${marker}-MARKER`)
    }
  })

  it('module off: surround picks neighbours from every row', async () => {
    runtime.public.foundryBlog = undefined
    const res = await get('/api/_foundry/content/surround?collection=blog&path=/blog/missing-publishat')
    expect(res.status).toBe(200)
    expect(JSON.parse(res.body).map((row: { path: string } | null) => row?.path))
      .toEqual(['/blog/live-post', '/blog/quoted-live'])
  })

  it('module on: the same requests are filtered', async () => {
    runtime.public.foundryBlog = { prefix: '/blog' }
    expect((await get('/api/_foundry/content/page?collection=blog&path=/blog/missing-publishat')).status).toBe(204)
    expect((await get('/api/_foundry/content/surround?collection=blog&path=/blog/missing-publishat')).status).toBe(404)
  })
})
