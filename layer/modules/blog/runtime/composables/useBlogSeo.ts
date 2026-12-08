import { hasProtocol, joinURL } from 'ufo'
import type { BlogPost } from '../types'
import { articleFromPost, useArticleSchema } from '../../../../app/composables/useArticleSchema'

/**
 * Article meta + canonical for a post. Canonical is the post's own value, else site URL +
 * path (`opts.path`, else the route's: the secret preview page passes the live post's path
 * so its head equals the live one). `og:url` follows the canonical and `og:image` is
 * absolute. A post without an image gets the generated share card from BlogShareCard.vue,
 * which the pages render beside the post (it needs the live path on the preview page).
 * Article + author Person go into the site's schema graph, with the absolute image.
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
  useArticleSchema({ ...articleFromPost(post), image: ogImage })
}
