// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { HIDDEN, blogContentApp } from '../helpers/blog-content-app'

vi.mock('@nuxt/content/server', async () => (await import('../helpers/blog-content-app')).fakeContentServer)
vi.mock('@nuxt/content/runtime', () => ({ decompressTree: (body: unknown) => body }))
vi.mock('@nuxtjs/mdc/runtime', () => ({ stringifyMarkdown: async (body: unknown) => String(body) }))
mockNuxtImport('useRuntimeConfig', () => () => ({ public: { foundryBlog: { prefix: '/blog' } } }))

// The 0.11.0 guard pattern-matched the RAW request pathname, but h3 dispatches
// on the decoded path, and Nuxt Content's raw route stripped a trailing `/index`.
// Every URL below returned 200 with the scheduled post's title and body on the
// built fixture (findings/liveness.md LIVE-1, product-validator-m0s.35). The
// trailing-slash forms are in sec-routes-guard-trailing-slash.test.ts.
let get: Awaited<ReturnType<typeof blogContentApp>>
beforeAll(async () => {
  get = await blogContentApp()
})

const PAGE = 'collection=blog&path=/blog/scheduled-post'

describe('liveness: hidden posts stay hidden on every spelling the router accepts', () => {
  it.each([
    '/raw/blog/scheduled-post%2Emd',
    '/%72aw/blog/scheduled-post.md',
    '/raw/%62log/scheduled-post.md',
    '/raw/blog/scheduled-post/index.md',
    '/raw/blog/scheduled%2Dpost.md',
  ])('raw markdown 404s: %s', async (path) => {
    const res = await get(path)
    expect(res.status).toBe(404)
    expect(res.body).not.toMatch(HIDDEN)
  })

  it('a percent-encoded page endpoint answers like a missing post', async () => {
    const res = await get(`/api/_foundry/content/%70age?${PAGE}`)
    expect(res.status).toBe(204)
    expect(res.body).not.toMatch(HIDDEN)
  })

  it('a percent-encoded surround endpoint cannot walk to hidden posts', async () => {
    const res = await get('/api/_foundry/content/%73urround?collection=blog&path=/blog/live-post&fields=title,draft,body')
    expect(res.body).not.toMatch(HIDDEN)
    // Starting the walk ON a hidden post is a 404, not a list of its neighbours.
    expect((await get('/api/_foundry/content/surround?collection=blog&path=/blog/draft-post')).status).toBe(404)
  })

  it('control: live posts and other collections are untouched', async () => {
    expect((await get('/raw/%62log/live-post.md')).body).toContain('SECRET-LIVE-MARKER')
    expect((await get('/api/_foundry/content/page?collection=blog&path=/blog/live-post')).body).toContain('SECRET-LIVE-MARKER')
    expect((await get('/api/_foundry/content/page?collection=pages&path=/')).status).toBe(204)
  })
})
