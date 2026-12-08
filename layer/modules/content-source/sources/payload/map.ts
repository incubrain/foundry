// A Payload post doc as a Foundry BlogPost. Pure. Lifted from drewmacgibbon.com
// layers/payload/server/utils/cms-read.ts (`cmsPostToBlogPost`); the prefix is passed in.
import type { BlogPost } from '../../../blog/runtime/types'
import { readMinutes } from '../../../blog/core/post.mjs'
import { htmlText, htmlToMinimark } from '../../runtime/server/html'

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
  author?: { name?: string | null } | null
  tags?: string[] | null
  content_html?: string | null
  meta?: { description?: string | null } | null
  _status?: 'draft' | 'published'
}
export interface CmsList<T> { docs: T[], totalDocs: number, hasNextPage: boolean }

/** A CMS post as Foundry's BlogPost. `body` is minimark, as Nuxt Content stores it. */
export function cmsPostToBlogPost(doc: CmsPostDoc, prefix: string): BlogPost {
  const cover = doc.coverImage && typeof doc.coverImage === 'object' ? doc.coverImage : null
  return {
    path: `${prefix}/${doc.slug}`,
    title: doc.title,
    description: doc.excerpt || doc.meta?.description || undefined,
    publishAt: doc.publishedAt || doc.createdAt || '',
    updatedAt: doc.updatedAt,
    author: doc.author?.name || undefined,
    tags: doc.tags?.length ? doc.tags : undefined,
    image: cover ? { src: cover.url, alt: cover.alt || doc.title } : undefined,
    readTime: readMinutes(htmlText(doc.content_html)),
    body: htmlToMinimark(doc.content_html),
  }
}
