// @vitest-environment node
// sec-web audit: buildRSSFeed (layer/modules/rss/server/utils/rss-feed.ts)
// escapes titles/descriptions but interpolates `siteUrl`, `channel.link`,
// `item.link`, `item.guid` and the atom:link `channel.title` slug raw.
//
// On a site with no `site.url`, /blog/rss.xml builds every URL from the
// request: nuxt-site-config infers the origin from X-Forwarded-Host, so
//   curl -H 'X-Forwarded-Host: evil.example/"><x:script xmlns:x="http://www.w3.org/1999/xhtml">alert(1)</x:script>' /blog/rss.xml
// returns that markup verbatim inside <link> and breaks out of the atom:link
// href attribute — an XHTML <script> that runs if a browser renders the feed —
// in a response sent with `Cache-Control: public, max-age=300` (verified on a built fixture).
import { describe, it, expect } from 'vitest'
import { buildRSSFeed } from '@incubrain/foundry/modules/rss/server/utils/rss-feed'

const PAYLOAD = 'https://evil.example/"><x:script xmlns:x="http://www.w3.org/1999/xhtml">alert(1)</x:script>'
const BARE_AMP = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-f]+;)/i

const channel = (over: Record<string, unknown> = {}) => ({
  title: 'Site Writing',
  link: `${PAYLOAD}/blog`,
  description: 'd',
  items: [{ title: 't', link: `${PAYLOAD}/blog/p`, guid: `${PAYLOAD}/blog/p`, pubDate: 'Thu, 01 Jan 2026 09:00:00 GMT' }],
  ...over,
})

describe('sec-web: RSS feed escapes every interpolated value', () => {
  // audit: SECW-4 RSS URLs are not XML-escaped — remove .fails when fixed
  it.fails('a request-derived site URL cannot inject elements or break out of attributes', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const xml = buildRSSFeed(channel() as any, PAYLOAD)
    expect(xml).not.toContain('<x:script')
    expect(xml).not.toMatch(/href="[^"]*"><x:script/)
  })

  // audit: SECW-4 RSS URLs are not XML-escaped — remove .fails when fixed
  it.fails('a site name containing & still yields well-formed XML (atom:link slug)', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const xml = buildRSSFeed(channel({ title: 'Tom & Jerry Writing', link: 'https://s.example/blog', items: [] }) as any, 'https://s.example')
    expect(xml).not.toMatch(BARE_AMP)
  })
})
