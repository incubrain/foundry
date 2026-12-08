import { describe, it, expect } from 'vitest'
import { applyContentLastmod, parseSitemap } from '@incubrain/foundry/shared/sitemap'
import {
  INDEXNOW_KEY_PATH,
  indexNowPayload,
  selectChangedUrls,
} from '@incubrain/foundry/modules/indexnow/server/utils/indexnow'

// product-validator-j9u.3: lastmod from content dates; opt-in IndexNow.
describe('applyContentLastmod', () => {
  it('uses updated over date, as a YYYY-MM-DD day', () => {
    const url: Record<string, unknown> = { loc: '/a' }
    applyContentLastmod(url, { date: '2026-10-01', updated: '2026-12-01' })
    expect(url.lastmod).toBe('2026-12-01')
  })

  it('falls back to date, and accepts Date values', () => {
    const url: Record<string, unknown> = { loc: '/a' }
    applyContentLastmod(url, { date: new Date('2026-10-01T12:00:00Z') })
    expect(url.lastmod).toBe('2026-10-01')
  })

  it('removes a default lastmod rather than keep a build-time stamp', () => {
    const url: Record<string, unknown> = { loc: '/a', lastmod: '2026-12-08T10:00:00Z' }
    applyContentLastmod(url, {})
    expect('lastmod' in url).toBe(false)
    applyContentLastmod(url, { updated: 'garbage' })
    expect('lastmod' in url).toBe(false)
  })

  it('is self-contained, because @nuxtjs/sitemap serialises it with toString()', () => {
    const rebuilt = new Function(`return (${applyContentLastmod.toString()})`)() as typeof applyContentLastmod
    const url: Record<string, unknown> = { loc: '/a' }
    rebuilt(url, { updated: '2026-12-01' })
    expect(url.lastmod).toBe('2026-12-01')
  })
})

describe('parseSitemap', () => {
  it('reads urls with and without lastmod', () => {
    const xml = `<?xml version="1.0"?><urlset>
      <url><loc>https://x.test/</loc><lastmod>2026-12-01</lastmod></url>
      <url><loc><![CDATA[https://x.test/b]]></loc></url>
    </urlset>`
    expect(parseSitemap(xml)).toEqual({
      urls: [{ loc: 'https://x.test/', lastmod: '2026-12-01' }, { loc: 'https://x.test/b' }],
      sitemaps: [],
    })
  })

  it('reads child sitemaps of an index', () => {
    const xml = '<sitemapindex><sitemap><loc>https://x.test/sitemap-pages.xml</loc></sitemap></sitemapindex>'
    expect(parseSitemap(xml).sitemaps).toEqual(['https://x.test/sitemap-pages.xml'])
  })
})

describe('selectChangedUrls', () => {
  const now = Date.parse('2026-12-08T00:00:00Z')
  const entries = [
    { loc: 'https://x.test/new', lastmod: '2026-12-05' },
    { loc: 'https://x.test/old', lastmod: '2026-10-01' },
    { loc: 'https://x.test/undated' },
    { loc: 'https://x.test/sent', lastmod: '2026-12-06' },
  ]

  it('keeps recent, dated URLs not already submitted with the same lastmod', () => {
    const changed = selectChangedUrls(entries, { now, lookbackDays: 7, previous: { 'https://x.test/sent': '2026-12-06' } })
    expect(changed.map(e => e.loc)).toEqual(['https://x.test/new'])
  })

  it('resubmits a URL whose lastmod moved since the last ping', () => {
    const changed = selectChangedUrls(entries, { now, lookbackDays: 7, previous: { 'https://x.test/sent': '2026-12-01' } })
    expect(changed.map(e => e.loc)).toEqual(['https://x.test/new', 'https://x.test/sent'])
  })
})

describe('indexNowPayload', () => {
  it('scopes the key file to the site root', () => {
    expect(indexNowPayload('https://udmal.com', 'abc123', ['https://udmal.com/a'])).toEqual({
      host: 'udmal.com',
      key: 'abc123',
      keyLocation: `https://udmal.com${INDEXNOW_KEY_PATH}`,
      urlList: ['https://udmal.com/a'],
    })
  })
})
