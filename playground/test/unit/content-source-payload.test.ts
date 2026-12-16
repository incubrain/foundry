// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  absolutizeMediaUrls,
  CMS_PREVIEW_MAX_TTL,
  cmsCacheKey,
  cmsCachePrefixes,
  cmsPreviewRefusal,
  cmsQuery,
  previewTokenFrom,
  signCmsPreview,
} from '../../../layer/modules/content-source/sources/payload/cms'
import { htmlToMinimark } from '../../../layer/modules/content-source/runtime/server/html'
import { cmsPostToBlogPost, type CmsPostDoc } from '../../../layer/modules/content-source/sources/payload/map'

const now = () => Math.floor(Date.now() / 1000)

describe('cmsQuery', () => {
  it('injects tenant and published status, default depth, sorted keys', () => {
    const { params } = cmsQuery('posts', 'acme', { limit: '5' })
    expect(params.get('where[tenant.slug][equals]')).toBe('acme')
    expect(params.get('where[_status][equals]')).toBe('published')
    expect(params.get('depth')).toBe('1')
    const keys = [...params.keys()]
    expect(keys).toEqual([...keys].sort())
  })
  it('strips caller-supplied tenant, status, id and draft filters', () => {
    const { params } = cmsQuery('posts', 'acme', {
      'where[tenant.slug][equals]': 'evil',
      'where[_status][equals]': 'draft',
      'where[id][equals]': '9',
      'draft': 'true',
    })
    expect(params.get('where[tenant.slug][equals]')).toBe('acme')
    expect(params.get('where[_status][equals]')).toBe('published')
    expect(params.get('where[id][equals]')).toBeNull()
    expect(params.get('draft')).toBeNull()
  })
  it('draftId reads exactly that doc as a draft', () => {
    const { params } = cmsQuery('posts', 'acme', {}, { draftId: '42' })
    expect(params.get('draft')).toBe('true')
    expect(params.get('where[id][equals]')).toBe('42')
    expect(params.get('where[_status][equals]')).toBeNull()
  })
  it('keeps an explicit depth', () => {
    expect(cmsQuery('posts', 'a', { depth: '0' }).params.getAll('depth')).toEqual(['0'])
  })
})

describe('cache keys', () => {
  it('single-doc and list keys are distinct and stable', () => {
    const doc = cmsQuery('posts', 'a', { 'where[slug][equals]': 'hello-world', 'limit': '1' })
    const list = cmsQuery('posts', 'a', { limit: '1000' })
    expect(cmsCacheKey(doc)).toMatch(/^posts__s_hello_world__\w+$/)
    expect(cmsCacheKey(list)).toMatch(/^posts__list__\w+$/)
    expect(cmsCacheKey(doc)).toBe(cmsCacheKey(cmsQuery('posts', 'a', { 'limit': '1', 'where[slug][equals]': 'hello-world' })))
  })
  it('a different tenant changes the key', () => {
    expect(cmsCacheKey(cmsQuery('posts', 'a', {}))).not.toBe(cmsCacheKey(cmsQuery('posts', 'b', {})))
  })
  it('prefixes cover the doc and the lists, and match the keys', () => {
    const prefixes = cmsCachePrefixes('posts', 'hello-world')
    const key = `nitro:functions:cms:${cmsCacheKey(cmsQuery('posts', 'a', { 'where[slug][equals]': 'hello-world' }))}`
    expect(prefixes.some(p => key.startsWith(p))).toBe(true)
    const listKey = `nitro:functions:cms:${cmsCacheKey(cmsQuery('posts', 'a', {}))}`
    expect(prefixes.some(p => listKey.startsWith(p))).toBe(true)
    expect(cmsCachePrefixes('pages', 'x')[0]).toContain('pages__s_x__')
  })
})

describe('absolutizeMediaUrls', () => {
  it('prefixes relative media urls only, at any depth', () => {
    const data = {
      docs: [{ coverImage: { url: '/media/a.png', filename: 'a.png', mimeType: 'image/png' } }],
      link: { url: '/not-media' },
      abs: { url: 'https://cdn/x.png', filename: 'x.png', mimeType: 'image/png' },
    }
    absolutizeMediaUrls(data, 'https://cms.example.com/')
    expect(data.docs[0]!.coverImage.url).toBe('https://cms.example.com/media/a.png')
    expect(data.link.url).toBe('/not-media')
    expect(data.abs.url).toBe('https://cdn/x.png')
  })
})

describe('preview token', () => {
  const secret = 's3cret'
  const sign = (exp: number, id = '7', collection = 'posts') => signCmsPreview(secret, collection, id, exp)

  it('accepts a valid token', async () => {
    const exp = now() + 600
    expect(await cmsPreviewRefusal(secret, 'posts', { pid: '7', exp: String(exp), sig: await sign(exp) })).toBeNull()
  })
  it('refuses an expired token', async () => {
    const exp = now() - 5
    expect(await cmsPreviewRefusal(secret, 'posts', { pid: '7', exp: String(exp), sig: await sign(exp) })).toBe('preview token expired')
  })
  it('refuses a TTL beyond the maximum', async () => {
    const exp = now() + CMS_PREVIEW_MAX_TTL + 100
    expect(await cmsPreviewRefusal(secret, 'posts', { pid: '7', exp: String(exp), sig: await sign(exp) })).toMatch(/outlives/)
  })
  it('refuses a bad signature, another doc, another collection, another secret', async () => {
    const exp = now() + 600
    const sig = await sign(exp)
    expect(await cmsPreviewRefusal(secret, 'posts', { pid: '7', exp: String(exp), sig: sig.replace(/.$/, c => (c === '0' ? '1' : '0')) })).toBe('invalid preview token')
    expect(await cmsPreviewRefusal(secret, 'posts', { pid: '8', exp: String(exp), sig })).toBe('invalid preview token')
    expect(await cmsPreviewRefusal(secret, 'pages', { pid: '7', exp: String(exp), sig })).toBe('invalid preview token')
    expect(await cmsPreviewRefusal('other', 'posts', { pid: '7', exp: String(exp), sig })).toBe('invalid preview token')
  })
  it('refuses missing, malformed and unconfigured', async () => {
    expect(await cmsPreviewRefusal(secret, 'posts', { pid: '7' })).toBe('missing preview token')
    expect(await cmsPreviewRefusal(secret, 'posts', { pid: 'a b', exp: '123', sig: 'x' })).toBe('malformed preview token')
    expect(await cmsPreviewRefusal(secret, 'posts', { pid: '7', exp: 'soon', sig: 'x' })).toBe('malformed preview token')
    expect(await cmsPreviewRefusal('', 'posts', { pid: '7', exp: '1', sig: 'x' })).toMatch(/not configured/)
  })
  it('previewTokenFrom reads strings only', () => {
    expect(previewTokenFrom({ pid: '1', exp: ['2'], sig: 3 })).toEqual({ pid: '1', exp: undefined, sig: undefined })
  })
})

describe('htmlToMinimark sanitising', () => {
  const run = (html: string) => JSON.stringify(htmlToMinimark(html).value)

  it('drops unsafe elements with their children', () => {
    for (const tag of ['script', 'style', 'iframe', 'object', 'form']) {
      expect(run(`<p>a</p><${tag}>boom<b>x</b></${tag}><p>z</p>`)).not.toMatch(/boom|"x"/)
    }
    for (const tag of ['embed', 'input', 'link', 'meta', 'base']) {
      expect(run(`<p>a</p><${tag} src="/x" href="/x">`)).toBe('[["p",{},"a"]]')
    }
    expect(run('<p>a</p><script>alert(1)</script>')).toBe('[["p",{},"a"]]')
  })

  it('drops on* attributes, style and srcdoc, keeps the rest', () => {
    expect(run('<p onclick="x()" ONMOUSEOVER="y" style="color:red" srcdoc="s" title="t">a</p>')).toBe('[["p",{"title":"t"},"a"]]')
  })

  it('drops href and src that are not http(s), relative, anchor, mailto or tel', () => {
    expect(run('<a href="javascript:alert(1)">x</a>')).toBe('[["a",{},"x"]]')
    expect(run('<a href="  JaVaScRiPt:alert(1)">x</a>')).toBe('[["a",{},"x"]]')
    expect(run('<a href="&#106;avascript:x">x</a>')).toBe('[["a",{},"x"]]')
    expect(run('<img src="data:image/png;base64,AA">')).toBe('[["img",{}]]')
    expect(run('<a href="https://a.example">1</a><a href="/p">2</a><a href="#h">3</a><a href="mailto:a@b.c">4</a><a href="tel:1">5</a>')).not.toMatch(/"x"/)
    expect(JSON.parse(run('<a href="https://a.example">1</a><a href="/p">2</a><a href="#h">3</a>')).map((n: unknown[]) => (n[1] as { href: string }).href)).toEqual(['https://a.example', '/p', '#h'])
  })
})

describe('cmsPostToBlogPost', () => {
  const doc: CmsPostDoc = {
    id: 1,
    title: 'Hello',
    slug: 'hello',
    excerpt: null,
    meta: { description: 'From meta' },
    publishedAt: '2026-01-02T03:04:05.000Z',
    updatedAt: '2026-01-03T00:00:00.000Z',
    author: { name: 'Ada' },
    tags: ['a', 'b'],
    coverImage: { url: 'https://cms/x.png', alt: null, filename: 'x.png', mimeType: 'image/png' },
    content_html: '<h2>Intro</h2><p>One two three.</p>',
  }

  it('maps path, description fallback, cover, readTime and a minimark body', () => {
    const post = cmsPostToBlogPost(doc, '/blog')
    expect(post.path).toBe('/blog/hello')
    expect(post.description).toBe('From meta')
    expect(post.publishAt).toBe('2026-01-02T03:04:05.000Z')
    expect(post.author).toBe('Ada')
    expect(post.tags).toEqual(['a', 'b'])
    expect(post.image).toEqual({ src: 'https://cms/x.png', alt: 'Hello' })
    expect(post.readTime).toBe(1)
    expect((post.body as { type: string }).type).toBe('minimark')
  })
  it('prefers the excerpt, and leaves optional fields unset', () => {
    const post = cmsPostToBlogPost({ ...doc, excerpt: 'Short', coverImage: 3, tags: [], author: null, content_html: null }, '/b')
    expect(post.description).toBe('Short')
    expect(post.image).toBeUndefined()
    expect(post.tags).toBeUndefined()
    expect(post.author).toBeUndefined()
    expect((post.body as { type: string }).type).toBe('minimark')
  })
})
