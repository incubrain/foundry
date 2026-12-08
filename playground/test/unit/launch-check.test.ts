import { describe, it, expect } from 'vitest'
import {
  LAUNCH_CHECKLIST,
  checkBooking,
  checkCanonical,
  checkCoreGraph,
  checkOrganization,
  checkRobots,
  checkSignalExport,
  checkSitemap,
  checkUniqueMeta,
  formatResults,
  jsonLdNodes,
  robotsBlocks,
  runLaunchCheck,
  unlabelledControls,
} from '@incubrain/foundry/shared/launch-check'

// product-validator-j9u.2: the playbook's F items, checked against a site URL.
const SITE = 'https://udmal.test'
const BODY = 'Riverside rooms near the dam. '.repeat(12)

const graph = (types: Array<string | string[]>, org: Record<string, unknown> = { name: 'River Stay', sameAs: ['https://instagram.com/riverstay'] }) =>
  JSON.stringify({ '@context': 'https://schema.org', '@graph': types.map(t => ({ '@type': t, ...(String(t).includes('Organization') ? org : {}) })) })

const page = (path: string, opts: { title?: string, extra?: string, ld?: string } = {}) => `<!doctype html><html><head>
<title>${opts.title ?? `Title ${path}`}</title>
<meta name="description" content="Description ${path}">
<meta property="og:image" content="${SITE}/og.png">
<link rel="canonical" href="${SITE}${path === '/' ? '/' : path}">
<script type="application/ld+json" data-nuxt-schema-org>${opts.ld ?? graph(['WebSite', 'WebPage', 'BreadcrumbList', ['Organization', 'LocalBusiness', 'LodgingBusiness']])}</script>
</head><body><main><p>${BODY}</p>${opts.extra ?? '<a href="https://wa.me/919876543210?text=Hi">Book on WhatsApp</a>'}</main><script>window.__NUXT__={}</script></body></html>`

const SITEMAP = `<urlset><url><loc>${SITE}/</loc><lastmod>2026-12-01</lastmod></url><url><loc>${SITE}/rooms</loc><lastmod>2026-11-20</lastmod></url></urlset>`
const ROBOTS = 'User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n'

const fakeFetch = (overrides: Record<string, { status: number, body: string }> = {}) => (async (input: string | URL) => {
  const path = new URL(String(input)).pathname
  const routes: Record<string, { status: number, body: string }> = {
    '/': { status: 200, body: page('/') },
    '/rooms': { status: 200, body: page('/rooms') },
    '/sitemap.xml': { status: 200, body: SITEMAP },
    '/robots.txt': { status: 200, body: ROBOTS },
    '/llms.txt': { status: 200, body: '# River Stay' },
    '/rooms.md': { status: 200, body: '# Rooms' },
    '/api/_signals/export': { status: 401, body: '' },
    ...overrides,
  }
  const route = routes[path] ?? { status: 404, body: 'not found' }
  return new Response(route.body, { status: route.status })
}) as typeof fetch

describe('runLaunchCheck', () => {
  it('passes every item on a healthy local-lodging site', async () => {
    const results = await runLaunchCheck(SITE, { fetch: fakeFetch(), kind: 'local-lodging' })

    expect(results.map(r => r.id)).toEqual(LAUNCH_CHECKLIST.map(i => i.id))
    expect(results.filter(r => !r.pass)).toEqual([])
    expect(formatResults(results)).toContain(`${LAUNCH_CHECKLIST.length}/${LAUNCH_CHECKLIST.length} checks pass`)
  })

  it('fails named items, with the file/URL in the detail, when the site regresses', async () => {
    const results = await runLaunchCheck(SITE, {
      fetch: fakeFetch({
        '/': { status: 200, body: '<html><head><title>T</title></head><body><div id="__nuxt"></div></body></html>' },
        '/llms.txt': { status: 404, body: '' },
        '/api/_signals/export': { status: 503, body: '' },
      }),
    })
    const failed = Object.fromEntries(results.filter(r => !r.pass).map(r => [r.id, r.detail]))

    expect(failed['ssr-content']).toContain('/ (200)')
    expect(failed['canonical']).toContain('/: no canonical')
    expect(failed['agent-surfaces']).toContain('/llms.txt')
    expect(failed['signal-export']).toContain('NUXT_SIGNAL_EXPORT_TOKEN')
    expect(failed['organization']).toBeDefined()
  })
})

describe('individual checks', () => {
  it('robots: answer engines must not be blocked; training may be', () => {
    expect(checkRobots(ROBOTS).pass).toBe(true)
    expect(robotsBlocks(ROBOTS, 'GPTBot')).toBe(true)
    const blocked = checkRobots('User-agent: *\nDisallow: /\n')
    expect(blocked.pass).toBe(false)
    expect(blocked.detail).toContain('OAI-SearchBot')
    expect(checkRobots(undefined).pass).toBe(false)
  })

  it('sitemap: needs URLs with lastmod, and not one shared build timestamp', () => {
    expect(checkSitemap(SITEMAP).pass).toBe(true)
    expect(checkSitemap('<urlset><url><loc>https://x/</loc></url></urlset>').detail).toContain('no lastmod')
    const buildStamped = '<urlset><url><loc>https://x/a</loc><lastmod>2026-12-08T10:00:00Z</lastmod></url><url><loc>https://x/b</loc><lastmod>2026-12-08T10:00:00Z</lastmod></url></urlset>'
    expect(checkSitemap(buildStamped).detail).toContain('build time')
  })

  it('canonical: absolute, same host, https, no trailing slash', () => {
    const at = (href: string) => [{ url: '/rooms', status: 200, html: `<link rel="canonical" href="${href}">` }]
    expect(checkCanonical(at(`${SITE}/rooms`), SITE).pass).toBe(true)
    expect(checkCanonical(at('/rooms'), SITE).detail).toContain('not absolute')
    expect(checkCanonical(at('https://other.test/rooms'), SITE).detail).toContain('host')
    expect(checkCanonical(at('http://udmal.test/rooms'), SITE).detail).toContain('HTTPS')
    expect(checkCanonical(at(`${SITE}/rooms/`), SITE).detail).toContain('trailing slash')
  })

  it('organization + core graph: identity with sameAs, and the kind\'s type set', () => {
    const nodes = jsonLdNodes(page('/'))
    expect(checkOrganization(nodes).pass).toBe(true)
    expect(checkCoreGraph(nodes, 'local-lodging').pass).toBe(true)
    expect(checkCoreGraph(nodes, 'software').detail).toContain('SoftwareApplication')
    const noSameAs = jsonLdNodes(page('/', { ld: graph(['WebSite', 'Organization'], { name: 'X' }) }))
    expect(checkOrganization(noSameAs).detail).toContain('no sameAs')
    expect(() => jsonLdNodes('<script type="application/ld+json">{oops</script>')).toThrow()
  })

  it('unique meta: duplicate titles fail', () => {
    const pages = [
      { url: '/', status: 200, html: page('/', { title: 'Same' }) },
      { url: '/rooms', status: 200, html: page('/rooms', { title: 'Same' }) },
    ]
    expect(checkUniqueMeta(pages).detail).toContain('/rooms: title duplicates /')
  })

  it('booking: local sites need a detectable booking link; controls need labels', () => {
    const noLink = [{ url: '/', status: 200, html: page('/', { extra: '' }) }]
    expect(checkBooking(noLink, 'local-lodging').pass).toBe(false)
    expect(checkBooking(noLink, 'software').pass).toBe(true)
    expect(unlabelledControls('<label for="n">Name</label><input id="n"><input type="hidden" name="t"><label>Email <input name="e"></label>')).toEqual([])
    expect(unlabelledControls('<input name="phone"><button><svg></svg></button>')).toHaveLength(2)
    expect(unlabelledControls('<input aria-label="Phone"><button aria-label="Send">→</button>')).toEqual([])
  })

  it('signal export: 401 without a token, 200 with one', () => {
    expect(checkSignalExport(401, false).pass).toBe(true)
    expect(checkSignalExport(200, false).pass).toBe(false)
    expect(checkSignalExport(200, true).pass).toBe(true)
    expect(checkSignalExport(undefined, false).pass).toBe(false)
  })
})
