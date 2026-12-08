// Pages served from the content source (product-validator-0bj.4): the source first, the
// Markdown pages collection when the source has no such page, 404 when neither does.
// A PRODUCTION build of test/fixtures/pages (fixture source, `foundry.content.pages`).

import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'

await setup({
  rootDir: fileURLToPath(new URL('../fixtures/pages', import.meta.url)),
  build: true,
  server: true,
  browser: false,
  dev: false,
  setupTimeout: 300_000,
})

describe('pages from the content source', () => {
  it('renders the home page from the source, with its hero and a site component', async () => {
    const html = await $fetch<string>('/')
    expect(html).toContain('FIXTURE-SECTION on home')
    expect(html).toContain('Fixture Home')
    expect(html).toContain('Home from the source')
  })

  it('renders a page that exists only in the source: typed block, default and named slots', async () => {
    const html = await $fetch<string>('/from-source')
    expect(html).toContain('FIXTURE-SECTION typed')
    expect(html).toMatch(/NESTED-CONTENT-MARKER/)
    expect(html).toMatch(/data-fixture-bottom[^>]*>[\s\S]*BOTTOM-SLOT-MARKER/)
    expect(html).toMatch(/class="fx-class"/)
  })

  it('falls back to the Markdown page when the source has none', async () => {
    const html = await $fetch<string>('/markdown-only')
    expect(html).toContain('MARKDOWN-ONLY-MARKER')
  })

  it('404s an unknown path, a draft page and /home', async () => {
    for (const path of ['/nope', '/draft-page', '/home']) {
      const res = await fetch(path)
      expect(res.status, path).toBe(404)
      expect(await res.text(), path).not.toContain('SECRET-DRAFT-PAGE-MARKER')
    }
  })

  it('the preview page needs the token, and shows the draft with it', async () => {
    expect((await fetch('/api/_foundry/content/preview?collection=pages&slug=draft-page')).status).toBe(403)
    const res = await fetch('/api/_foundry/content/preview?collection=pages&slug=draft-page&token=fixture-preview')
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('SECRET-DRAFT-PAGE-MARKER')
    const html = await $fetch<string>('/preview/pages/draft-page?token=fixture-preview')
    expect(html).toContain('SECRET-DRAFT-PAGE-MARKER')
  })

  // Readers beyond the page itself (product-validator-0bj.5): a page only the source holds
  // is in the page list (search, navigation), raw Markdown, llms.txt, llms-full.txt, the
  // sitemap and the MCP tools; at a shared path the source copy wins; Markdown-only stays.
  describe('page readers', () => {
    it('the page list merges source and Markdown pages, source winning', async () => {
      const pages = await $fetch<{ path: string, title: string, source: boolean }[]>('/api/_foundry/content/pages')
      const at = (path: string) => pages.find(p => p.path === path)
      expect(at('/from-source')).toMatchObject({ title: 'From Source', source: true })
      expect(at('/markdown-only')).toMatchObject({ source: false })
      expect(at('/overlap')).toMatchObject({ title: 'Overlap From Source', source: true })
      expect(pages.filter(p => p.path === '/overlap')).toHaveLength(1)
      expect(pages.some(p => p.path === '/draft-page')).toBe(false)
    })

    it('raw Markdown: a source page, the source copy at a shared path, a Markdown-only page', async () => {
      const raw = await $fetch<string>('/raw/from-source.md')
      expect(raw).toContain('# From Source')
      expect(raw).toContain('NESTED-CONTENT-MARKER')
      const overlap = await $fetch<string>('/raw/overlap.md')
      expect(overlap).toContain('OVERLAP-SOURCE-MARKER')
      expect(overlap).not.toContain('OVERLAP-MARKDOWN-MARKER')
      expect(await $fetch<string>('/raw/markdown-only.md')).toContain('MARKDOWN-ONLY-MARKER')
      expect((await fetch('/raw/draft-page.md')).status).toBe(404)
    })

    it('llms.txt links source pages once, and the Markdown-only page', async () => {
      const txt = await $fetch<string>('/llms.txt')
      expect(txt).toContain('/raw/from-source.md')
      expect(txt).toContain('/raw/markdown-only.md')
      expect(txt.match(/\/raw\/overlap\.md/g)).toHaveLength(1)
      expect(txt).toContain('Overlap From Source')
      expect(txt).not.toContain('draft-page')
    })

    it('llms-full.txt holds source page bodies, not the shadowed Markdown copy', async () => {
      const full = await $fetch<string>('/llms-full.txt')
      expect(full).toContain('NESTED-CONTENT-MARKER')
      expect(full).toContain('OVERLAP-SOURCE-MARKER')
      expect(full).not.toContain('OVERLAP-MARKDOWN-MARKER')
      expect(full).toContain('MARKDOWN-ONLY-MARKER')
      expect(full).not.toContain('SECRET-DRAFT-PAGE-MARKER')
    })

    it('the sitemap lists source pages with lastmod = updatedAt', async () => {
      const xml = await $fetch<string>('/sitemap.xml')
      expect(xml).toMatch(/\/from-source<\/loc>[\s\S]*?2026-02-01/)
      expect(xml).not.toContain('draft-page')
    })

    it('the MCP list-pages tool lists the source-only page', async () => {
      const res = await fetch('/mcp', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'accept': 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list-pages', arguments: {} } }),
      })
      expect(res.status).toBe(200)
      const text = await res.text()
      expect(text).toContain('/from-source')
      expect(text).toContain('/markdown-only')
    })
  })
})
