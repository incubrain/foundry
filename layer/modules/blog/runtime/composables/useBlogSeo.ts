import { hasProtocol, joinURL } from 'ufo'
import type { BlogPost } from '../types'

/**
 * Article meta + canonical for a post. Canonical is the post's own value, else site URL +
 * path (`opts.path`, else the route's: the secret preview page passes the live post's path
 * so its head equals the live one). `og:url` follows the canonical and `og:image` is
 * absolute. A post without an image gets the layer's generated share card (the one
 * landing pages use), so every post shares with a picture.
 */
export const useBlogSeo = (post: BlogPost, opts: { path?: string } = {}) => {
  const route = useRoute()
  const site = useSiteConfig()
  const siteUrl = site.url || useRequestURL().origin
  const canonical = post.canonical || joinURL(siteUrl, opts.path ?? route.path)
  const image = post.image?.src
  const ogImage = image ? (hasProtocol(image) ? image : joinURL(siteUrl, image)) : undefined

  useSeoMeta({
    title: post.title,
    description: post.description,
    ogTitle: post.title,
    ogDescription: post.description,
    ogType: 'article',
    ogUrl: canonical,
    ogSiteName: site.name,
    ogImage,
    articlePublishedTime: post.publishAt,
    articleModifiedTime: post.updatedAt,
    articleAuthor: post.author ? [post.author] : undefined,
    articleTag: post.tags,
  })
  useHead({
    link: [{ rel: 'canonical', href: canonical }],
  })
  if (!ogImage) defineOgImageComponent('Landing', { title: post.title, description: post.description })
}
