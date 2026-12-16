import type { PageCollections } from '@nuxt/content'
import {
  useAppConfig,
  useLazyAsyncData,
  queryCollectionSearchSections,
} from '#imports'

/**
 * App-wide content search backing the `UContentSearch` command palette in app.vue.
 * Collections to index are driven by `appConfig.content.searchable`.
 */
export const useSearch = async () => {
  const appConfig = useAppConfig()
  const searchableCollections
    = appConfig.content?.searchable || ['pages']

  const { data: searchFiles } = useLazyAsyncData(
    'search_files',
    async () => {
      const fromSource = await fetchSourcePages()
      const held = new Set(fromSource.map(page => page.path))
      const sections = await Promise.all(
        searchableCollections.map((collection: string) =>
          queryCollectionSearchSections(collection as keyof PageCollections)
            .where('path', '<>', '/')
            .catch(() => []),
        ),
      )

      // A source page replaces the Markdown page at its path; its sections are `path#heading`.
      const local = sections.flat().filter(section => !held.has(String(section.id).split('#')[0]!))
      return [
        ...local,
        ...fromSource.map(page => ({ id: page.path, title: page.title, titles: [] as string[], level: 1, content: page.description ?? '' })),
      ]
    },
    { server: false },
  )

  return {
    searchFiles,
  }
}
