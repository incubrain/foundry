import type { MaybeRefOrGetter } from 'vue'

export interface ArticleSchemaPage {
  title?: string
  description?: string
  image?: string
  date?: string | Date
  updated?: string | Date
  author?: { name: string, url?: string, sameAs?: string[] }
}

const isoDate = (value?: string | Date) => {
  if (!value) return undefined
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString()
}

/**
 * A blog post (Nuxt Content or another content source, e.g. Payload) has no
 * page frontmatter — map its plain fields to the Article shape. Structural on
 * purpose, so the blog module's `BlogPostSummary` fits without an import.
 */
export interface ArticlePost {
  title?: string
  description?: string
  publishAt?: string
  updatedAt?: string
  /** The day the author last answered this again: wins over `updatedAt`. */
  revisedAt?: string
  author?: string
  image?: { src?: string } | string
}

export const articleFromPost = (post: ArticlePost): ArticleSchemaPage => ({
  title: post.title,
  description: post.description,
  image: typeof post.image === 'string' ? post.image : post.image?.src,
  date: post.publishAt,
  updated: post.revisedAt ?? post.updatedAt,
  author: post.author ? { name: post.author } : undefined,
})

/**
 * Plain Article + Person inputs from a post's frontmatter, or null for a page
 * that is not dated (no `date` means it is not a post). `dateModified` falls
 * back to `datePublished` so the pair is always consistent.
 */
export function articleSchemaInput(page: ArticleSchemaPage | null | undefined) {
  const published = isoDate(page?.date)
  if (!page || !published) return null
  const author = page.author?.name
    ? {
        name: page.author.name,
        ...(page.author.url ? { url: page.author.url } : {}),
        ...(page.author.sameAs?.length ? { sameAs: page.author.sameAs } : {}),
      }
    : undefined
  return {
    article: {
      headline: page.title,
      ...(page.description ? { description: page.description } : {}),
      ...(page.image ? { image: page.image } : {}),
      datePublished: published,
      dateModified: isoDate(page.updated) ?? published,
    },
    author,
  }
}

/**
 * Emits Article (author, datePublished, dateModified) and its author Person
 * from content frontmatter (product-validator-j9u.4). Merges into the site's
 * core graph from `useOrganizationSchema`: the Article links to `#webpage`
 * and, without a named author, to the site identity as publisher.
 *
 * Reactive on purpose — a layout instance can outlive a route change, and a
 * stale Article on the next post would be wrong data, not missing data.
 */
export function useArticleSchema(page: MaybeRefOrGetter<ArticleSchemaPage | null | undefined>) {
  useSchemaOrg(computed(() => {
    const input = articleSchemaInput(toValue(page))
    if (!input) return []
    const person = input.author ? definePerson(input.author) : undefined
    return [
      defineArticle({ ...input.article, ...(person ? { author: person } : {}) }),
      ...(person ? [person] : []),
    ]
  }))
}
