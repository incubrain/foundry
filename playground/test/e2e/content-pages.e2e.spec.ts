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
})
