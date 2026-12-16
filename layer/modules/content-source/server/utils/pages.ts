import type { H3Event } from 'h3'
import { queryCollection } from '@nuxt/content/server'
import type { Collections } from '@nuxt/content'
import { decompressTree } from '@nuxt/content/runtime'
import { stringifyMarkdown } from '@nuxtjs/mdc/runtime'
import source from '#foundry/content-source'
import siteComponents from '#foundry/content-components'
import { pageToDoc } from '../../runtime/server/blocks'
import { mergePages } from '../../runtime/merge-pages'
import type { PageListing } from '../../runtime/merge-pages'

/**
 * The content source's page at a site path as a Nuxt Content document, or null when the
 * source has none (or has no pages). `/` is the home page.
 */
export async function findSourcePage(event: H3Event, path: string) {
  if (!source.getPage) return null
  const page = await source.getPage(event, path.replace(/^\/+|\/+$/g, ''))
  return page ? pageToDoc(page, siteComponents) : null
}

/** `foundry.content.pages`: the source is asked for pages first. */
export const sourcePagesOn = (event: H3Event) =>
  (useRuntimeConfig(event).public.foundryContent as { pages?: boolean } | undefined)?.pages === true

/** Every published source page as a listing entry (the source caches its own reads). */
export async function listSourcePages(event: H3Event): Promise<PageListing[]> {
  if (!source.listPages) return []
  const pages = await source.listPages(event)
  return pages.map(({ path, title, description, updatedAt }) => ({ path, title, description, updatedAt, source: true }))
}

/** The Markdown (Nuxt Content `pages` collection) pages as listing entries. */
async function listMarkdownPages(event: H3Event): Promise<PageListing[]> {
  const rows = await queryCollection(event, 'pages' as keyof Collections)
    .select('path' as 'id', 'title' as 'id', 'description' as 'id')
    .all()
  return (rows as unknown as Record<string, string>[]).map(row => ({
    path: row.path!,
    title: row.title!,
    description: row.description,
  }))
}

/**
 * Every page the site serves: Markdown pages and, when `foundry.content.pages` is on, source
 * pages (a source page wins at the same path). A source that is down leaves the Markdown
 * pages listed, as page.get does.
 */
export async function listAllPages(event: H3Event): Promise<PageListing[]> {
  const local = await listMarkdownPages(event)
  if (!sourcePagesOn(event)) return local
  let fromSource: PageListing[] = []
  try {
    fromSource = await listSourcePages(event)
  }
  catch (error) {
    console.warn(`[foundry-content] source pages unavailable: ${error instanceof Error ? error.message : String(error)}`)
  }
  return mergePages(local, fromSource)
}

/** A source page document as Markdown, in the shape the Markdown raw route and llms-full.txt use. */
export async function sourcePageMarkdown(doc: NonNullable<Awaited<ReturnType<typeof findSourcePage>>>): Promise<string> {
  const body = (await stringifyMarkdown(decompressTree(doc.body as Parameters<typeof decompressTree>[0]), {})) ?? ''
  return body.trimStart().startsWith('# ') ? body : `# ${doc.title}\n\n${doc.description ? `> ${doc.description}\n\n` : ''}${body}`
}
