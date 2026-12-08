// The secret preview page's head equals the live post's head, robots aside
// (product-validator-0bj.7). Built for production from test/fixtures/blog (fixture source).

import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { $fetch, setup } from '@nuxt/test-utils/e2e'

await setup({
  rootDir: fileURLToPath(new URL('../fixtures/blog', import.meta.url)),
  build: true,
  server: true,
  browser: false,
  dev: false,
  setupTimeout: 300_000,
})

/** title, canonical and every <meta> (robots excluded) as sorted `key=content` lines. */
function head(html: string): string[] {
  const doc = html.slice(0, html.indexOf('</head>'))
  const out: string[] = []
  const title = doc.match(/<title[^>]*>([^<]*)<\/title>/)?.[1]
  if (title) out.push(`title=${title}`)
  for (const tag of doc.match(/<(meta|link)\b[^>]*>/g) ?? []) {
    const attr = (n: string) => tag.match(new RegExp(`\\s${n}="([^"]*)"`))?.[1]
    const key = attr('property') ?? attr('name')
    if (tag.startsWith('<meta') && key && !/robots/i.test(key)) out.push(`${key}=${attr('content')}`)
    if (tag.startsWith('<link') && attr('rel') === 'canonical') out.push(`canonical=${attr('href')}`)
  }
  return out.sort()
}

/** The page's JSON-LD graph, parsed. */
function graph(html: string): Record<string, unknown>[] {
  const json = html.match(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1]
  return json ? JSON.parse(json)['@graph'] ?? [] : []
}

describe('blog preview head equals the live head', () => {
  it.each(['live-post', 'rich-post'])('%s', async (slug) => {
    const live = head(await $fetch<string>(`/blog/${slug}`))
    const preview = head(await $fetch<string>(`/preview/posts/${slug}?token=fixture-preview`))
    expect(live.some(l => l.startsWith('canonical=')), 'canonical present').toBe(true)
    expect(live.some(l => l.startsWith('og:url=')), 'og:url present').toBe(true)
    expect(preview).toEqual(live)
  })

  it('a post with a cover has an absolute og:image; the preview shares it', async () => {
    const preview = head(await $fetch<string>('/preview/posts/rich-post?token=fixture-preview'))
    expect(preview.find(l => l.startsWith('og:image='))).toMatch(/^og:image=https?:\/\/.+\/cover\.png$/)
  })

  it('a post without a cover still gets a share card, at the live URL, with no token in it', async () => {
    const live = head(await $fetch<string>('/blog/live-post'))
    const preview = head(await $fetch<string>('/preview/posts/live-post?token=fixture-preview'))
    const image = live.find(l => l.startsWith('og:image='))
    expect(image, 'og:image present').toBeTruthy()
    expect(preview.find(l => l.startsWith('og:image='))).toBe(image)
    expect(preview.join('\n')).not.toContain('fixture-preview')
  })

  // The graph's @ids and WebPage/breadcrumb follow the route, so they name the preview URL
  // there; the preview is noindex, so only the Article's own fields must match the live ones.
  it.each(['live-post', 'rich-post'])('%s: the preview emits the live Article', async (slug) => {
    const article = (html: string) => {
      const node = graph(html).find(n => [n['@type']].flat().includes('Article'))
      if (!node) return undefined
      const { headline, description, image, datePublished, dateModified, author } = node
      return { headline, description, image, datePublished, dateModified, author: Boolean(author) }
    }
    const live = article(await $fetch<string>(`/blog/${slug}`))
    const preview = article(await $fetch<string>(`/preview/posts/${slug}?token=fixture-preview`))
    expect(live, 'Article in the live graph').toBeTruthy()
    expect(live?.headline).toBeTruthy()
    expect(live?.datePublished).toBeTruthy()
    expect(preview).toEqual(live)
    expect(JSON.stringify(preview)).not.toContain('fixture-preview')
  })

  it('the preview is noindex', async () => {
    const html = await $fetch<string>('/preview/posts/live-post?token=fixture-preview')
    expect(html).toMatch(/<meta[^>]+name="robots"[^>]+noindex/)
  })
})
