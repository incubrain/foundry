// A Payload post doc as a Foundry BlogPost. Pure. Lifted from drewmacgibbon.com
// layers/payload/server/utils/cms-read.ts (`cmsPostToBlogPost`); the prefix is passed in.
import type { BlogPost } from '../../../blog/runtime/types'
import { readMinutes } from '../../../blog/core/post.mjs'
import { htmlText, htmlToMinimark } from '../../runtime/server/html'
import type { ContentBlock, ContentPage } from '../../runtime/types'

export interface CmsMedia { url: string, alt?: string | null, filename: string, mimeType: string }
export interface CmsPostDoc {
  id: number | string
  title: string
  slug: string
  excerpt?: string | null
  coverImage?: CmsMedia | number | null
  publishedAt?: string | null
  createdAt?: string
  updatedAt?: string
  revisedAt?: string | null
  revisions?: { date?: string | null, note?: string | null }[] | null
  /** HTML of the post before its first revision. */
  firstVersion?: string | null
  author?: { name?: string | null } | null
  tags?: string[] | null
  content_html?: string | null
  meta?: { description?: string | null } | null
  _status?: 'draft' | 'published'
}
export interface CmsList<T> { docs: T[], totalDocs: number, hasNextPage: boolean }

function revisionsOf(doc: CmsPostDoc): Pick<BlogPost, 'revisions' | 'firstVersion'> {
  // A row still being typed in the admin (live preview) may have no date yet.
  const rows = (doc.revisions ?? []).flatMap(r => r.date ? [{ date: r.date, note: r.note ?? '' }] : [])
  return {
    ...(rows.length ? { revisions: rows } : {}),
    ...(doc.firstVersion ? { firstVersion: htmlToMinimark(doc.firstVersion) } : {}),
  }
}

/** A CMS post as Foundry's BlogPost. `body` is minimark, as Nuxt Content stores it. */
export function cmsPostToBlogPost(doc: CmsPostDoc, prefix: string): BlogPost {
  const cover = doc.coverImage && typeof doc.coverImage === 'object' ? doc.coverImage : null
  return {
    path: `${prefix}/${doc.slug}`,
    title: doc.title,
    description: doc.excerpt || doc.meta?.description || undefined,
    publishAt: doc.publishedAt || doc.createdAt || '',
    updatedAt: doc.updatedAt,
    // Left off, not undefined, so a post never revised maps as it always did.
    ...(doc.revisedAt ? { revisedAt: doc.revisedAt } : {}),
    ...revisionsOf(doc),
    author: doc.author?.name || undefined,
    tags: doc.tags?.length ? doc.tags : undefined,
    image: cover ? { src: cover.url, alt: cover.alt || doc.title } : undefined,
    readTime: readMinutes(htmlText(doc.content_html)),
    body: htmlToMinimark(doc.content_html),
  }
}

export interface CmsPageDoc {
  id: number | string
  title: string
  slug: string
  hero?: boolean | null
  description?: string | null
  appLayout?: string | null
  layout?: ContentBlock[] | null
  meta?: { title?: string | null, description?: string | null, image?: CmsMedia | number | null } | null
  updatedAt?: string
  _status?: 'draft' | 'published'
}

/** The page slug that is the site root. */
export const HOME_SLUG = 'home'

/** `home` is `/`; any other slug is its path. */
export const pagePath = (slug: string) => (slug === HOME_SLUG ? '/' : `/${slug}`)

/** A CMS page as a Foundry ContentPage (its blocks stay as Payload sent them). */
export function cmsPageToContentPage(doc: CmsPageDoc): ContentPage {
  const image = doc.meta?.image && typeof doc.meta.image === 'object' ? doc.meta.image.url : undefined
  const seo = { title: doc.meta?.title || undefined, description: doc.meta?.description || undefined, image }
  return {
    path: pagePath(doc.slug),
    title: doc.title,
    description: doc.description || doc.meta?.description || undefined,
    updatedAt: doc.updatedAt,
    hero: doc.hero === true,
    appLayout: doc.appLayout || undefined,
    seo: seo.title || seo.description || seo.image ? seo : undefined,
    blocks: doc.layout ?? [],
  }
}
