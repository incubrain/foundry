import type { ContentBlock } from '../../runtime/types'

/** One post in a site's `content.fixture.json` (the no-CMS source). */
export interface FixturePost {
  slug: string
  title: string
  description?: string
  /** ISO 8601; the post goes live at this instant. */
  publishAt: string
  updatedAt?: string
  revisedAt?: string
  revisions?: { date: string, note: string }[]
  /** The body before its first revision, as rich-text HTML. */
  firstVersion?: string
  author?: string
  tags?: string[]
  image?: { src: string, alt: string }
  /** The body as rich-text HTML (what a CMS would hand over). */
  html: string
  draft?: boolean
  canonical?: string
}

/** One page in `content.fixture.json`: `home` (or an empty slug) is `/`. */
export interface FixturePage {
  slug: string
  title: string
  description?: string
  hero?: boolean
  appLayout?: string
  /** Blocks as the CMS sends them: `{ blockType, ...fields }`. */
  blocks: ContentBlock[]
  draft?: boolean
  updatedAt?: string
}

export interface ContentFixture {
  posts?: FixturePost[]
  pages?: FixturePage[]
}
