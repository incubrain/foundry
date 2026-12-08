/**
 * Discovery launch check (product-validator-j9u.2): the playbook's "F" items —
 * the ones Foundry owns — verified against a built or deployed site URL. Run
 * via the `foundry-launch-check` bin (`layer/bin/foundry-launch-check.mjs`); every
 * check here is a pure function over fetched text so it is testable without a
 * network.
 *
 * Out of scope by design (they need accounts or a browser, and live with the
 * project or epic product-validator-j9u): Search Console/Bing verification,
 * the Lighthouse agentic audit, MCP Apps cards, a verified-agent challenge,
 * and whether Polaris's export cursor advances.
 */
import { AI_SEARCH_AGENTS, AI_USER_FETCHERS } from './ai-agents'
import { WHATSAPP_HOSTS } from './business-facts'
import type { SiteKind } from './business-facts'
import { SIGNAL_EXPORT_ROUTE } from './constants'
import { parseSitemap } from './sitemap'

/** The checklist, in run order — the one list the CLI, docs and tests read. */
export const LAUNCH_CHECKLIST = [
  { id: 'ssr-content', label: 'Key pages return full content in the HTML (no-JS fetch shows body text)' },
  { id: 'canonical', label: 'Canonical URL on every key page: absolute, HTTPS, one host' },
  { id: 'sitemap', label: '/sitemap.xml lists pages, each with a content-derived lastmod' },
  { id: 'robots', label: '/robots.txt allows search and answer-engine crawlers' },
  { id: 'organization', label: 'Organization JSON-LD parses, with sameAs' },
  { id: 'core-graph', label: 'Core graph and the site kind\'s type set are present' },
  { id: 'unique-meta', label: 'Title and description unique per key page; og:image set' },
  { id: 'agent-surfaces', label: '/llms.txt and a .md alternate respond' },
  { id: 'booking', label: 'Booking links are booking_click-detectable; forms labelled' },
  { id: 'signal-export', label: 'Signal export reachable and token-protected' },
] as const

export type LaunchCheckId = (typeof LAUNCH_CHECKLIST)[number]['id']

export interface CheckResult {
  id: LaunchCheckId
  label: string
  pass: boolean
  detail: string
}

/** Crawlers robots.txt must let in: classic search plus every answer engine. */
export const REQUIRED_CRAWLERS = ['Googlebot', 'Bingbot', ...AI_SEARCH_AGENTS, ...AI_USER_FETCHERS] as const

/** Identifies the check as a bot so its own fetches land as `visitor.class: 'bot'`. */
export const LAUNCH_CHECK_USER_AGENT = 'FoundryLaunchCheck/1.0 (+bot; no-js)'

/** Visible text below this many characters means the HTML shell is empty. */
const MIN_BODY_TEXT = 200
const KEY_PAGE_LIMIT = 5

type Node = Record<string, unknown>

const LOCAL_TYPES = ['LocalBusiness']

/** `@type` values a site of this kind must expose beside the core graph. */
export function expectedTypes(kind?: SiteKind): string[] {
  const core = ['WebSite', 'WebPage', 'BreadcrumbList']
  switch (kind) {
    case 'local-lodging':
    case 'local-service': return [...core, ...LOCAL_TYPES]
    case 'software': return [...core, 'Organization', 'SoftwareApplication']
    case 'products': return [...core, 'Organization', 'Product']
    default: return [...core, 'Organization']
  }
}

// ---------------------------------------------------------------- HTML helpers

const attr = (tag: string, name: string) =>
  new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1]

const tags = (html: string, name: string) =>
  [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(m => m[0])

export function visibleText(html: string): string {
  const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html
  return body
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function canonicalOf(html: string): string | undefined {
  const link = tags(html, 'link').find(t => /\brel\s*=\s*["']canonical["']/i.test(t))
  return link ? attr(link, 'href') : undefined
}

export function metaContent(html: string, key: string): string | undefined {
  const tag = tags(html, 'meta').find(t => attr(t, 'name') === key || attr(t, 'property') === key)
  return tag ? attr(tag, 'content') : undefined
}

export const titleOf = (html: string) => /<title(?:\s[^>]*)?>([^<]*)<\/title>/i.exec(html)?.[1]?.trim()

/** Every JSON-LD node on the page, `@graph`s flattened. Unparseable blocks throw. */
export function jsonLdNodes(html: string): Node[] {
  const blocks = [...html.matchAll(/<script\s[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
  return blocks.flatMap(([, json]) => {
    const parsed = JSON.parse(json!) as Node | Node[]
    const roots = Array.isArray(parsed) ? parsed : [parsed]
    return roots.flatMap(root => (Array.isArray(root['@graph']) ? root['@graph'] as Node[] : [root]))
  })
}

export const typesOf = (node: Node): string[] => {
  const type = node['@type']
  return Array.isArray(type) ? type.map(String) : type ? [String(type)] : []
}

// ---------------------------------------------------------------- pure checks

export interface FetchedPage {
  url: string
  status: number
  html: string
}

export function checkSsrContent(pages: FetchedPage[]): Omit<CheckResult, 'id' | 'label'> {
  const thin = pages.filter(p => p.status !== 200 || visibleText(p.html).length < MIN_BODY_TEXT)
  return thin.length
    ? { pass: false, detail: `no server-rendered body text on ${thin.map(p => `${p.url} (${p.status})`).join(', ')}` }
    : { pass: true, detail: `${pages.length} key page(s) render body text without JS` }
}

export function checkCanonical(pages: FetchedPage[], siteUrl: string): Omit<CheckResult, 'id' | 'label'> {
  const site = new URL(siteUrl)
  const local = ['localhost', '127.0.0.1'].includes(site.hostname)
  const problems = pages.flatMap((page) => {
    const href = canonicalOf(page.html)
    if (!href) return [`${page.url}: no canonical`]
    let url: URL
    try {
      url = new URL(href)
    }
    catch {
      return [`${page.url}: canonical "${href}" is not absolute`]
    }
    if (url.host !== site.host) return [`${page.url}: canonical host ${url.host} ≠ ${site.host}`]
    if (!local && url.protocol !== 'https:') return [`${page.url}: canonical is not HTTPS`]
    if (url.pathname !== '/' && url.pathname.endsWith('/')) return [`${page.url}: canonical has a trailing slash`]
    return []
  })
  return problems.length ? { pass: false, detail: problems.join('; ') } : { pass: true, detail: 'every key page has one absolute canonical' }
}

export function checkSitemap(xml: string | undefined): Omit<CheckResult, 'id' | 'label'> {
  if (!xml) return { pass: false, detail: '/sitemap.xml did not respond' }
  const { urls } = parseSitemap(xml)
  if (!urls.length) return { pass: false, detail: '/sitemap.xml lists no URLs' }
  const missing = urls.filter(u => !u.lastmod)
  if (missing.length) return { pass: false, detail: `${missing.length}/${urls.length} URL(s) have no lastmod, e.g. ${missing[0]!.loc}` }
  // Every lastmod identical to the second is a build timestamp, not content dates.
  const stamps = new Set(urls.map(u => u.lastmod))
  if (urls.length > 1 && stamps.size === 1 && urls[0]!.lastmod!.includes('T')) {
    return { pass: false, detail: `all ${urls.length} lastmods are ${urls[0]!.lastmod} — build time, not content dates` }
  }
  return { pass: true, detail: `${urls.length} URL(s), all with lastmod` }
}

/** Is `/` disallowed for this user agent under robots.txt's group rules? */
export function robotsBlocks(robots: string, userAgent: string): boolean {
  const groups: Array<{ agents: string[], allow: string[], disallow: string[] }> = []
  let current: (typeof groups)[number] | undefined
  let lastWasAgent = false
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim()
    const [field, ...rest] = line.split(':')
    const value = rest.join(':').trim()
    const key = field?.trim().toLowerCase()
    if (key === 'user-agent') {
      if (!lastWasAgent || !current) groups.push(current = { agents: [], allow: [], disallow: [] })
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
      continue
    }
    lastWasAgent = false
    if (!current) continue
    if (key === 'allow' && value) current.allow.push(value)
    if (key === 'disallow' && value) current.disallow.push(value)
  }
  const ua = userAgent.toLowerCase()
  const group = groups.find(g => g.agents.some(a => a !== '*' && ua.includes(a)))
    ?? groups.find(g => g.agents.includes('*'))
  if (!group) return false
  return group.disallow.includes('/') && !group.allow.includes('/')
}

export function checkRobots(robots: string | undefined): Omit<CheckResult, 'id' | 'label'> {
  if (robots === undefined) return { pass: false, detail: '/robots.txt did not respond' }
  const blocked = REQUIRED_CRAWLERS.filter(ua => robotsBlocks(robots, ua))
  return blocked.length
    ? { pass: false, detail: `robots.txt blocks ${blocked.join(', ')}` }
    : { pass: true, detail: `${REQUIRED_CRAWLERS.length} search and answer crawlers allowed` }
}

export function checkOrganization(nodes: Node[]): Omit<CheckResult, 'id' | 'label'> {
  const org = nodes.find(n => typesOf(n).includes('Organization') || typesOf(n).includes('LocalBusiness'))
  if (!org) return { pass: false, detail: 'no Organization or LocalBusiness node' }
  if (!org.name) return { pass: false, detail: 'identity node has no name' }
  const sameAs = Array.isArray(org.sameAs) ? org.sameAs : org.sameAs ? [org.sameAs] : []
  if (!sameAs.length) return { pass: false, detail: `${String(org.name)} has no sameAs profiles` }
  return { pass: true, detail: `${String(org.name)} with ${sameAs.length} sameAs profile(s)` }
}

export function checkCoreGraph(nodes: Node[], kind?: SiteKind): Omit<CheckResult, 'id' | 'label'> {
  const present = new Set(nodes.flatMap(typesOf))
  const missing = expectedTypes(kind).filter(t => !present.has(t))
  return missing.length
    ? { pass: false, detail: `missing ${missing.join(', ')}${kind ? ` for kind ${kind}` : ''}` }
    : { pass: true, detail: `${[...present].sort().join(', ')}` }
}

export function checkUniqueMeta(pages: FetchedPage[]): Omit<CheckResult, 'id' | 'label'> {
  const problems: string[] = []
  const seen = { title: new Map<string, string>(), description: new Map<string, string>() }
  for (const page of pages) {
    const values = { title: titleOf(page.html), description: metaContent(page.html, 'description') }
    for (const key of ['title', 'description'] as const) {
      const value = values[key]
      if (!value) problems.push(`${page.url}: no ${key}`)
      else if (seen[key].has(value)) problems.push(`${page.url}: ${key} duplicates ${seen[key].get(value)}`)
      else seen[key].set(value, page.url)
    }
    if (!metaContent(page.html, 'og:image')) problems.push(`${page.url}: no og:image`)
  }
  return problems.length ? { pass: false, detail: problems.join('; ') } : { pass: true, detail: 'titles and descriptions unique; og:image set' }
}

/** Anchors booking_click detects (runtime/utils/booking.ts uses the same rules). */
const BOOKING_HREF = new RegExp(`^(?:tel:|whatsapp:|https?://(?:${WHATSAPP_HOSTS.map(h => h.replace(/\./g, '\\.')).join('|')})\\b)`, 'i')

export function bookingLinks(html: string): string[] {
  return tags(html, 'a').filter(a => BOOKING_HREF.test(attr(a, 'href') ?? '') || /\bdata-booking\b/i.test(a))
}

/** Unlabelled form controls and buttons without an accessible name. */
export function unlabelledControls(html: string): string[] {
  const labelled = new Set(tags(html, 'label').map(l => attr(l, 'for')).filter(Boolean))
  const wrapped = [...html.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)].map(m => m[1]!)
  const named = (tag: string) => !!(attr(tag, 'aria-label') || attr(tag, 'aria-labelledby') || attr(tag, 'title'))
  const controls = [...tags(html, 'input'), ...tags(html, 'select'), ...tags(html, 'textarea')]
    .filter(t => !/\btype\s*=\s*["'](?:hidden|submit|button|reset)["']/i.test(t))
    .filter((t) => {
      const id = attr(t, 'id')
      return !named(t) && !(id && labelled.has(id)) && !wrapped.some(w => w.includes(t))
    })
  const buttons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)]
    .filter(([, attrs, inner]) => !named(`<button ${attrs}>`) && !visibleText(inner!).length)
    .map(match => match[0].slice(0, 60))
  return [...controls.map(t => t.slice(0, 60)), ...buttons]
}

export function checkBooking(pages: FetchedPage[], kind?: SiteKind): Omit<CheckResult, 'id' | 'label'> {
  const links = pages.flatMap(p => bookingLinks(p.html))
  const local = kind === 'local-lodging' || kind === 'local-service'
  if (local && !links.length) return { pass: false, detail: `kind ${kind} but no wa.me / tel: / data-booking link on the key pages` }
  const unlabelled = pages.flatMap(p => unlabelledControls(p.html).map(c => `${p.url}: ${c}`))
  if (unlabelled.length) return { pass: false, detail: `unlabelled controls — ${unlabelled.slice(0, 3).join('; ')}` }
  return { pass: true, detail: `${links.length} booking link(s); every form control labelled` }
}

export function checkSignalExport(status: number | undefined, withToken: boolean): Omit<CheckResult, 'id' | 'label'> {
  if (status === undefined) return { pass: false, detail: `${SIGNAL_EXPORT_ROUTE} did not respond` }
  if (withToken) return status === 200 ? { pass: true, detail: 'export answered with the token' } : { pass: false, detail: `export answered ${status} with the token` }
  if (status === 401) return { pass: true, detail: 'export is up and token-protected (401 without a token)' }
  if (status === 503) return { pass: false, detail: 'export disabled: NUXT_SIGNAL_EXPORT_TOKEN is not set' }
  return { pass: false, detail: `export answered ${status} without a token (expected 401)` }
}

// ---------------------------------------------------------------- runner

export interface LaunchCheckOptions {
  fetch?: typeof globalThis.fetch
  kind?: SiteKind
  /** Paths to check besides `/`; default: the first few sitemap URLs. */
  pages?: string[]
  /** NUXT_SIGNAL_EXPORT_TOKEN, to check the export answers 200 rather than 401. */
  token?: string
}

export async function runLaunchCheck(siteUrl: string, options: LaunchCheckOptions = {}): Promise<CheckResult[]> {
  const doFetch = options.fetch ?? globalThis.fetch
  const base = siteUrl.replace(/\/+$/, '')
  const get = async (path: string, headers: Record<string, string> = {}) => {
    try {
      const response = await doFetch(path.startsWith('http') ? path : `${base}${path}`, {
        headers: { 'user-agent': LAUNCH_CHECK_USER_AGENT, ...headers },
        redirect: 'follow',
      })
      return { status: response.status, text: await response.text() }
    }
    catch {
      return undefined
    }
  }
  const ok = (r?: { status: number, text: string }) => (r && r.status === 200 ? r.text : undefined)

  const sitemapXml = ok(await get('/sitemap.xml'))
  const sitemapPaths = sitemapXml ? parseSitemap(sitemapXml).urls.map(u => new URL(u.loc).pathname) : []
  const paths = [...new Set(['/', ...(options.pages ?? sitemapPaths)])].slice(0, KEY_PAGE_LIMIT)
  const pages: FetchedPage[] = await Promise.all(paths.map(async (path) => {
    const r = await get(path, { accept: 'text/html' })
    return { url: path, status: r?.status ?? 0, html: r?.text ?? '' }
  }))
  const home = pages[0]!

  let nodes: Node[] = []
  let jsonLdError: string | undefined
  try {
    nodes = jsonLdNodes(home.html)
  }
  catch (error) {
    jsonLdError = `JSON-LD does not parse: ${(error as Error).message}`
  }

  const mdPath = paths.find(p => p !== '/') ?? '/index'
  const [llms, markdown, exported] = await Promise.all([
    get('/llms.txt'),
    get(`${mdPath}.md`),
    get(SIGNAL_EXPORT_ROUTE, options.token ? { authorization: `Bearer ${options.token}` } : {}),
  ])
  const agentProblems = [
    ...(ok(llms) ? [] : ['/llms.txt']),
    ...(ok(markdown) ? [] : [`${mdPath}.md`]),
  ]

  const results: Record<LaunchCheckId, Omit<CheckResult, 'id' | 'label'>> = {
    'ssr-content': checkSsrContent(pages),
    'canonical': checkCanonical(pages, siteUrl),
    'sitemap': checkSitemap(sitemapXml),
    'robots': checkRobots(ok(await get('/robots.txt'))),
    'organization': jsonLdError ? { pass: false, detail: jsonLdError } : checkOrganization(nodes),
    'core-graph': jsonLdError ? { pass: false, detail: jsonLdError } : checkCoreGraph(nodes, options.kind),
    'unique-meta': checkUniqueMeta(pages),
    'agent-surfaces': agentProblems.length
      ? { pass: false, detail: `no response from ${agentProblems.join(', ')}` }
      : { pass: true, detail: `/llms.txt and ${mdPath}.md respond` },
    'booking': checkBooking(pages, options.kind),
    'signal-export': checkSignalExport(exported?.status, !!options.token),
  }
  return LAUNCH_CHECKLIST.map(item => ({ ...item, ...results[item.id] }))
}

export function formatResults(results: CheckResult[]): string {
  const lines = results.map(r => `${r.pass ? 'PASS' : 'FAIL'}  ${r.label}\n      ${r.detail}`)
  const passed = results.filter(r => r.pass).length
  return `${lines.join('\n')}\n\n${passed}/${results.length} checks pass`
}
