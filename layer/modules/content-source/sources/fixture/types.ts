/** One post in a site's `content.fixture.json` (the no-CMS source). */
export interface FixturePost {
  slug: string
  title: string
  description?: string
  /** ISO 8601; the post goes live at this instant. */
  publishAt: string
  updatedAt?: string
  author?: string
  tags?: string[]
  image?: { src: string, alt: string }
  /** The body as rich-text HTML (what a CMS would hand over). */
  html: string
  draft?: boolean
  canonical?: string
}

export interface ContentFixture {
  posts?: FixturePost[]
  pages?: unknown[]
}
