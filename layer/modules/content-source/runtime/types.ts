import type { H3Event } from 'h3'
import type { BlogPost, BlogPostSummary } from '../../blog/runtime/types'

/**
 * A content source: where a site's posts (and, with `foundry.content.pages`, its pages)
 * come from. Payload is the built-in one; `fixture` serves a JSON file with no CMS.
 * Another CMS plugs in as a folder whose `server.ts` default-exports one of these.
 *
 * A source answers PUBLISHED content only. Foundry decides liveness (`publishAt`) per
 * request after the read, so a source may cache freely. Drafts come only through the
 * preview methods, each of which checks the secret link's token itself.
 */
export interface ContentSource {
  /** Shown in errors and the preview page's data attribute. */
  name: string
  /** Every published post (Foundry filters by `publishAt` and sorts). */
  listPosts: (event: H3Event) => Promise<BlogPostSummary[]>
  /** One published post by slug, or null. */
  getPost: (event: H3Event, slug: string) => Promise<BlogPost | null>
  /**
   * One post as a draft, for the secret preview link. `query` is the link's query string.
   * Throws a 403 when the token is refused; null when there is no such post.
   */
  previewPost?: (event: H3Event, slug: string, query: Record<string, unknown>) => Promise<BlogPost | null>
  /** Live preview (a CMS admin frame): unsaved form state in, the post as it would render out. */
  livePost?: (event: H3Event, id: string, query: Record<string, unknown>, body: unknown) => Promise<BlogPost>
  /** One published page by slug (`''` is the home page), or null. */
  getPage?: (event: H3Event, slug: string) => Promise<ContentPage | null>
  /** Every published page. */
  listPages?: (event: H3Event) => Promise<ContentPageSummary[]>
  /** One page as a draft, for the secret preview link. Same rules as `previewPost`. */
  previewPage?: (event: H3Event, slug: string, query: Record<string, unknown>) => Promise<ContentPage | null>
  /** The CMS publish hook: clear whatever this source caches. Authenticates the call itself. */
  revalidate?: (event: H3Event) => Promise<RevalidateResult>
}

export interface RevalidateResult {
  revalidated: boolean
  keys: string[]
  reason?: string
}

export interface ContentPageSummary {
  /** Site path, `/` for the home page. */
  path: string
  title: string
  description?: string
  updatedAt?: string
}

/** One block of a page: `blockType` names the component; the other fields are its props. */
export interface ContentBlock {
  blockType: string
  id?: string
  [field: string]: unknown
}

export interface ContentPage extends ContentPageSummary {
  /** Render the page hero from title + description. */
  hero?: boolean
  /** Nuxt layout name. */
  appLayout?: string
  seo?: { title?: string, description?: string, image?: string }
  blocks: ContentBlock[]
}

/** Identity helper with types, for a source folder's `server.ts`. */
export const defineContentSource = (source: ContentSource): ContentSource => source

/** Module options under `foundry.content` in nuxt.config. */
export interface ContentSourceOptions {
  /** `'payload'` (default), `'fixture'`, or a folder path relative to the site root. */
  source?: string
  /** The fixture source's data file, relative to the site root. */
  fixture?: string
  /** Serve pages from the source (the Markdown pages collection stays until it is removed). */
  pages?: boolean
  /** Base path of the secret preview pages; must match the CMS tenant's previewUrl path. */
  preview?: string
  /**
   * Exact origins allowed to frame a post preview page and talk to it (the preview bridge).
   * Empty (the default) turns the bridge off.
   */
  previewParents?: string[]
}

export interface ContentSourceModuleOptions {
  content?: ContentSourceOptions
}

/** Resolved options as exposed in `runtimeConfig.public.foundryContent`. */
export interface ContentSourceRuntimeConfig {
  source: string
  pages: boolean
  preview: string
  /** The preview page streams unsaved edits from the CMS admin (payload). */
  livePreview: boolean
  previewParents: string[]
}
