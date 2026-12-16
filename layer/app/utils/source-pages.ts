import type { ContentNavigationItem } from '@nuxt/content'

interface SourcePage { path: string, title: string, description?: string }

/**
 * Pages only the content source holds (`foundry.content.pages`), from the server so the
 * browser never talks to the CMS. Empty when the option is off or the request fails.
 */
export async function fetchSourcePages(): Promise<SourcePage[]> {
  if (!(useRuntimeConfig().public.foundryContent as { pages?: boolean } | undefined)?.pages) return []
  const pages = await $fetch<(SourcePage & { source?: boolean })[]>('/api/_foundry/content/pages').catch(() => [])
  return pages.filter(page => page.source && page.path !== '/')
}

const dropPaths = (items: ContentNavigationItem[], paths: Set<string>): ContentNavigationItem[] =>
  items
    .filter(item => !paths.has(item.path))
    .map(item => (item.children ? { ...item, children: dropPaths(item.children, paths) } : item))

/** A navigation tree with the source pages in it; a source page replaces the Markdown one at its path. */
export function withSourceNavigation(tree: ContentNavigationItem[], pages: SourcePage[]): ContentNavigationItem[] {
  if (!pages.length) return tree
  const paths = new Set(pages.map(page => page.path))
  return [
    ...dropPaths(tree, paths),
    ...pages.map(page => ({ title: page.title, path: page.path, stem: page.path.slice(1), description: page.description }) as ContentNavigationItem),
  ]
}
