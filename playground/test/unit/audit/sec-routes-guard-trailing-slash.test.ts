// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { HIDDEN, blogContentApp } from '../helpers/blog-content-app'

vi.mock('@nuxt/content/server', async () => (await import('../helpers/blog-content-app')).fakeContentServer)
vi.mock('@nuxt/content/runtime', () => ({ decompressTree: (body: unknown) => body }))
vi.mock('@nuxtjs/mdc/runtime', () => ({ stringifyMarkdown: async (body: unknown) => String(body) }))
mockNuxtImport('useRuntimeConfig', () => () => ({ public: { foundryBlog: { prefix: '/blog' } } }))

// Nitro's router serves `/api/_foundry/content/page/` and `/raw/blog/<slug>.md/`
// with the same handlers as the slash-less paths. The 0.11.0 guard matched the
// exact pathnames, so these leaked every hidden post (product-validator-m0s.35).
// The handlers now filter the rows themselves; these go through h3's real router.
let get: Awaited<ReturnType<typeof blogContentApp>>
beforeAll(async () => {
  get = await blogContentApp()
})

describe('sec-routes: trailing slash on the blog content routes', () => {
  it('page/ answers a scheduled post like a missing one', async () => {
    const res = await get('/api/_foundry/content/page/?collection=blog&path=/blog/scheduled-post')
    expect(res.status).toBe(204)
    expect(res.body).not.toMatch(HIDDEN)
  })

  it('surround/ names only live neighbours', async () => {
    const res = await get('/api/_foundry/content/surround/?collection=blog&path=/blog/live-post&fields=title,body')
    expect(res.status).toBe(200)
    expect(res.body).not.toMatch(HIDDEN)
    expect(JSON.parse(res.body)).toEqual([null, expect.objectContaining({ path: '/blog/quoted-live' })])
  })

  it('/raw/blog/<slug>.md/ 404s a draft and a scheduled post', async () => {
    for (const slug of ['scheduled-post', 'draft-post']) {
      const res = await get(`/raw/blog/${slug}.md/`)
      expect(res.status).toBe(404)
      expect(res.body).not.toMatch(HIDDEN)
    }
  })

  it('control: a live post is served on both spellings', async () => {
    expect((await get('/api/_foundry/content/page/?collection=blog&path=/blog/live-post')).body).toContain('SECRET-LIVE-MARKER')
    expect((await get('/raw/blog/live-post.md/')).body).toContain('SECRET-LIVE-MARKER')
    expect((await get('/raw/blog/live-post.md')).body).toMatch(/^# Live Post\n/)
  })
})
