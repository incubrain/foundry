// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createApp, createRouter, toWebHandler } from 'h3'
import source from '#foundry/content-source'

mockNuxtImport('useRuntimeConfig', () => () => ({ public: { foundryBlog: { prefix: '/blog', title: 'Blog' } } }))

// The fixture source (layer/modules/content-source/sources/fixture) over
// test/fixtures/blog/content.fixture.json, and the shared routes in front of it.
const event = {} as never

describe('fixture source', () => {
  it('lists published posts only, with path and read time', async () => {
    const list = await source.listPosts(event)
    expect(list.map(p => p.path)).not.toContain('/blog/draft-post')
    expect(list.find(p => p.path === '/blog/live-post')).toMatchObject({ title: 'Live Post', readTime: 1 })
  })

  it('getPost answers a published post, never a draft', async () => {
    const post = await source.getPost(event, 'live-post')
    expect(JSON.stringify(post?.body)).toContain('SECRET-LIVE-MARKER')
    expect(await source.getPost(event, 'draft-post')).toBeNull()
    expect(await source.getPost(event, 'nope')).toBeNull()
  })

  it('preview is refused without the token and allowed with it', async () => {
    await expect(source.previewPost!(event, 'draft-post', {})).rejects.toMatchObject({ statusCode: 403, statusMessage: expect.stringMatching(/^Draft read refused/) })
    await expect(source.previewPost!(event, 'draft-post', { token: 'wrong' })).rejects.toMatchObject({ statusCode: 403 })
    const draft = await source.previewPost!(event, 'draft-post', { token: 'fixture-preview' })
    expect(JSON.stringify(draft?.body)).toContain('SECRET-DRAFT-MARKER')
    expect(await source.previewPost!(event, 'nope', { token: 'fixture-preview' })).toBeNull()
  })

  it('revalidate reports that nothing is cached', async () => {
    expect(await source.revalidate!(event)).toEqual({ revalidated: false, keys: [], reason: 'fixture source caches nothing' })
  })
})

describe('shared content endpoints', () => {
  let get: (path: string, init?: RequestInit) => Promise<Response>
  beforeAll(async () => {
    const [preview, live, revalidate] = await Promise.all([
      import('@incubrain/foundry/modules/content-source/server/api/preview.get'),
      import('@incubrain/foundry/modules/content-source/server/api/live.post'),
      import('@incubrain/foundry/modules/content-source/server/api/revalidate.post'),
    ])
    const router = createRouter({ preemptive: true })
      .get('/api/_foundry/content/preview', preview.default)
      .post('/api/_foundry/content/live/:collection/:id', live.default)
      .post('/api/cms/revalidate', revalidate.default)
    const handle = toWebHandler(createApp().use(router))
    get = (path, init) => handle(new Request(`http://localhost${path}`, init))
  })

  it('preview: 403 without the token, still no-store and noindex', async () => {
    const res = await get('/api/_foundry/content/preview?collection=posts&slug=draft-post')
    expect(res.status).toBe(403)
    expect(await res.text()).not.toContain('SECRET-DRAFT-MARKER')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('preview: a draft with the token, with private headers', async () => {
    const res = await get('/api/_foundry/content/preview?collection=posts&slug=draft-post&token=fixture-preview')
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('SECRET-DRAFT-MARKER')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('preview: 404 for a missing post or another collection', async () => {
    expect((await get('/api/_foundry/content/preview?collection=posts&slug=nope&token=fixture-preview')).status).toBe(404)
    expect((await get('/api/_foundry/content/preview?collection=pages&slug=live-post&token=fixture-preview')).status).toBe(404)
  })

  it('live preview is 404 on a source without it, with the private headers', async () => {
    const res = await get('/api/_foundry/content/live/posts/1', { method: 'POST', body: '{}' })
    expect(res.status).toBe(404)
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  it('revalidate answers through the source', async () => {
    const res = await get('/api/cms/revalidate', { method: 'POST' })
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ revalidated: false })
  })
})

describe('llms.txt Blog section', () => {
  type Hook = (...args: unknown[]) => unknown
  async function hooks() {
    vi.stubGlobal('defineNitroPlugin', (fn: (app: unknown) => void) => fn)
    const registered: Record<string, Hook> = {}
    let onRequest: Hook = () => {}
    const hookOnce = (_: string, fn: Hook) => {
      onRequest = fn
    }
    const hook = (name: string, fn: Hook) => {
      registered[name] = fn
    }
    const plugin = (await import('@incubrain/foundry/modules/blog/server/plugins/discovery')).default as unknown as (app: unknown) => void
    plugin({ hooks: { hookOnce, hook } })
    onRequest()
    return registered
  }

  it('lists live posts only, linked to the raw route; replaces a Markdown blog section', async () => {
    const h = await hooks()
    const options = {
      domain: 'https://site.example/',
      contentRawMarkdown: { rewriteLLMSTxt: true },
      sections: [{ title: 'Journal', contentCollection: 'blog', links: [{ title: 'old', href: '/blog/old' }] }, { title: 'Pages', contentCollection: 'pages' }],
    }
    await h['llms:generate']!(event, options)
    const blog = options.sections.find(s => s.contentCollection === 'blog') as { title: string, links: { title: string, href: string }[] }
    expect(blog.title).toBe('Journal')
    expect(blog.links.map(l => l.href)).toEqual([
      'https://site.example/raw/blog/rich-post.md',
      'https://site.example/raw/blog/quoted-live.md',
      'https://site.example/raw/blog/live-post.md',
    ])
    expect(options.sections.some(s => s.title === 'Pages')).toBe(true)
  })

  it('links the page itself when raw rewriting is off, and adds a section when none existed', async () => {
    const h = await hooks()
    const options = { contentRawMarkdown: false as const, sections: [] as { title: string, contentCollection?: string, links?: { href: string }[] }[] }
    await h['llms:generate']!(event, options)
    expect(options.sections[0]).toMatchObject({ title: 'Blog', contentCollection: 'blog' })
    expect(options.sections[0]!.links!.map(l => l.href)).toEqual(['/blog/rich-post', '/blog/quoted-live', '/blog/live-post'])
  })

  it('llms-full.txt appends each live post as Markdown, never a hidden one', async () => {
    const h = await hooks()
    const contents: string[] = ['# Home']
    await h['llms:generate:full']!(event, {}, contents)
    expect(contents).toHaveLength(4)
    expect(contents.join('\n')).toContain('SECRET-LIVE-MARKER')
    expect(contents.join('\n')).not.toMatch(/SECRET-(DRAFT|SCHEDULED|MISSING|BADDATE)-MARKER/)
  })

  it('sitemap lists live posts', async () => {
    const h = await hooks()
    const ctx = { urls: [{ loc: '/' }], event }
    await h['sitemap:input']!(ctx)
    expect(ctx.urls.map(u => u.loc)).toEqual(['/', '/blog/rich-post', '/blog/quoted-live', '/blog/live-post'])
  })
})
