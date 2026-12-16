import type { H3Event } from 'h3'
import { queryCollection } from '@nuxt/content/server'
import { findSourcePage, listSourcePages, sourcePageMarkdown, sourcePagesOn } from '../utils/pages'

// `foundry.content.pages`: llms.txt, llms-full.txt and the sitemap list the content source's
// pages besides the Markdown ones (a source page wins at the same path). Same pattern as the
// blog's discovery plugin: the llms hooks run AFTER Nuxt Content's own, so they are added on
// the first request, once every plugin has registered its hooks.

interface Link { title: string, description?: string, href: string }
interface Section { title: string, description?: string, contentCollection?: string, links?: Link[] }
interface LlmsOptions {
  domain?: string
  sections: Section[]
  contentRawMarkdown?: false | { rewriteLLMSTxt?: boolean }
}

export default defineNitroPlugin((nitroApp) => {
  const on = <A extends unknown[]>(name: string, fn: (...args: A) => unknown) =>
    (nitroApp.hooks as unknown as { hook: (n: string, f: (...a: A) => unknown) => void }).hook(name, fn)

  // The source's pages, or none when pages are off or the source is down (Markdown pages stay).
  const sourcePages = async (event: H3Event) => {
    if (!sourcePagesOn(event)) return []
    return listSourcePages(event).catch((error) => {
      console.warn(`[foundry-content] source pages unavailable: ${error instanceof Error ? error.message : String(error)}`)
      return []
    })
  }

  let ready = false
  nitroApp.hooks.hookOnce('request', () => {
    if (ready) return
    ready = true

    // llms.txt — the `pages` section loses its Markdown links at source paths and gains the source's.
    on('llms:generate', async (event: H3Event, options: LlmsOptions) => {
      const pages = await sourcePages(event)
      if (!pages.length) return
      const raw = !!options.contentRawMarkdown && options.contentRawMarkdown.rewriteLLMSTxt !== false
      const base = (options.domain ?? '').replace(/\/+$/, '')
      const href = (path: string) => `${base}${raw ? `/raw${path === '/' ? '/index' : path}.md` : path}`
      const held = new Set(pages.map(page => page.path))
      const links = pages.map(page => ({ title: page.title, description: page.description, href: href(page.path) }))
      const section = options.sections.find(s => s.contentCollection === 'pages')
      if (!section) {
        options.sections.push({ title: 'Pages', contentCollection: 'pages', links })
        return
      }
      const own = new Set([...held].map(href))
      section.links = [...(section.links ?? []).filter(link => !own.has(link.href)), ...links]
    })

    // llms-full.txt — a Markdown page at a source path is rendered from the source, and
    // source-only pages are appended, both in the raw route's format.
    on('content:llms:generate:document', async (event: H3Event, doc: Record<string, unknown>) => {
      if (!sourcePagesOn(event) || typeof doc.path !== 'string') return
      const page = await findSourcePage(event, doc.path).catch(() => null)
      if (page) Object.assign(doc, page)
    })
    on('llms:generate:full', async (event: H3Event, _options: unknown, contents: string[]) => {
      const local = new Set((await queryCollection(event, 'pages' as never).select('path' as never).all().catch(() => []) as { path: string }[]).map(row => row.path))
      for (const summary of await sourcePages(event)) {
        if (local.has(summary.path)) continue
        const doc = await findSourcePage(event, summary.path).catch(() => null)
        if (doc) contents.push(await sourcePageMarkdown(doc))
      }
    })
  })

  // sitemap — source pages (the Markdown ones come from the page tree).
  on('sitemap:input', async (ctx: { urls: { loc: string }[], event?: H3Event }) => {
    if (!ctx.event) return
    const known = new Set(ctx.urls.map(u => u.loc))
    for (const page of await sourcePages(ctx.event)) {
      if (!known.has(page.path)) ctx.urls.push({ loc: page.path, lastmod: page.updatedAt } as { loc: string })
    }
  })
})
