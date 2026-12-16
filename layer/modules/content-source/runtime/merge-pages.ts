/** One page in a listing: a Markdown page or a content-source page. */
export interface PageListing {
  path: string
  title: string
  description?: string
  updatedAt?: string
  /** True when the page comes from the content source (it wins over Markdown at the same path). */
  source?: boolean
}

const key = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path) || '/'

/**
 * The one merge every page reader uses: all source pages, plus the Markdown pages whose path
 * the source does not hold. Order: Markdown pages first (their own order), then source-only.
 */
export function mergePages(local: PageListing[], source: PageListing[]): PageListing[] {
  const held = new Set(source.map(page => key(page.path)))
  return [
    ...local.filter(page => !held.has(key(page.path))).map(page => ({ ...page, source: false })),
    ...source.map(page => ({ ...page, source: true })),
  ]
}
