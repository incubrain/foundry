export interface BlogImage {
  src: string
  alt: string
}

/** What `/api/_foundry/blog/posts` returns per live post. */
export interface BlogPostSummary {
  path: string
  title: string
  description?: string
  /** ISO 8601 UTC. */
  publishAt: string
  updatedAt?: string
  /** The day the author last answered this again (ISO 8601). Readers see "Updated". */
  revisedAt?: string
  canonical?: string
  author?: string
  tags?: string[]
  image?: BlogImage
  /** Whole minutes to read; computed at build unless the post sets it. */
  readTime?: number
}

/** A live post with its parsed body, ready for `<ContentRenderer>`. */
export interface BlogPost extends BlogPostSummary {
  body: unknown
  /** Oldest first; the first row is the first version's. Shown from two rows up. */
  revisions?: BlogRevision[]
  /** The body before its first revision, as minimark. */
  firstVersion?: unknown
}

export interface BlogRevision {
  date: string
  note: string
}

/** Module options under `foundry.blog` in nuxt.config. */
export interface BlogOptions {
  /** Off by default — a site opts in. */
  enabled?: boolean
  /** URL prefix of the list and post pages; must match the `blog` collection's `prefix`. */
  prefix?: string
  /** Heading and feed title of the list page. */
  title?: string
  /** Show "N min read" on the list cards and the post byline. */
  readTime?: boolean
  /** Render `post.image` as a 16:9 header image (max 1040px) above the post body. */
  postImage?: boolean
  /** Width of the post body column as a CSS length (e.g. `680px`); unset keeps `max-w-3xl`. */
  readingWidth?: string
  /** Style the post body as a reading column (size, leading, rhythm). */
  typography?: boolean
}

export interface BlogModuleOptions {
  blog?: BlogOptions
}

/** Resolved options as exposed in `runtimeConfig.public.foundryBlog`. */
export interface BlogRuntimeConfig {
  prefix: string
  title: string
  readTime: boolean
  postImage: boolean
  readingWidth: string
  typography: boolean
}

/** The `blog` group of `content/config/site.yml` — the blog pages' copy. */
export interface BlogCopy {
  eyebrow?: string
  heading?: string
  description?: string
  empty?: string
  /** Post tag → label; also renders the type filter on the list. */
  types?: Record<string, string>
  pillars?: Record<string, string>
  allLabel?: string
  filterLabel?: string
  author?: { name: string, avatar?: string }
  /** Copy above a revised post's history. */
  revisions?: { heading?: string, intro?: string, first?: string }
}
