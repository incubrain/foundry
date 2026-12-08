import type { H3Event } from 'h3'
import source from '#foundry/content-source'
import { pageToDoc } from '../../runtime/server/blocks'

/**
 * The content source's page at a site path as a Nuxt Content document, or null when the
 * source has none (or has no pages). `/` is the home page.
 */
export async function findSourcePage(event: H3Event, path: string) {
  if (!source.getPage) return null
  const page = await source.getPage(event, path.replace(/^\/+|\/+$/g, ''))
  return page ? pageToDoc(page) : null
}

/** `foundry.content.pages`: the source is asked for pages first. */
export const sourcePagesOn = (event: H3Event) =>
  (useRuntimeConfig(event).public.foundryContent as { pages?: boolean } | undefined)?.pages === true
