import type { H3Event } from 'h3'
import { decompressTree } from '@nuxt/content/runtime'
import { stringifyMarkdown } from '@nuxtjs/mdc/runtime'
import { findLivePost, queryLivePosts } from '../utils/posts'

// Discovery surfaces: llms.txt, llms-full.txt and the sitemap list the LIVE posts, read
// from the content source (never from a Nuxt Content collection).
//
// ORDER: the llms hooks below must run AFTER nuxt-llms' own (it builds `sections`;
// we then replace the blog's). Plugin order is not stable: installed from npm, this
// plugin registers before the others (product-validator-m0s.45). So they are added on
// the first request, once every plugin has registered its hooks.

interface Link { title: string, description?: string, href: string }
interface Section { title: string, description?: string, contentCollection?: string, links?: Link[] }
interface LlmsOptions {
  domain?: string
  sections: Section[]
  contentRawMarkdown?: false | { rewriteLLMSTxt?: boolean }
}
type Tree = Parameters<typeof decompressTree>[0]

export default defineNitroPlugin((nitroApp) => {
  const on = <A extends unknown[]>(name: string, fn: (...args: A) => unknown) =>
    (nitroApp.hooks as unknown as { hook: (n: string, f: (...a: A) => unknown) => void }).hook(name, fn)

  // The live posts, or none when the source is down: one warning, and the blog section is skipped.
  const livePosts = (event: H3Event) => queryLivePosts(event).catch((error) => {
    console.warn(`[foundry-blog] live posts unavailable, skipped: ${error instanceof Error ? error.message : String(error)}`)
    return []
  })

  // Concurrent first requests (prerender) all enter before hookOnce unregisters, hence `ready`.
  let ready = false
  nitroApp.hooks.hookOnce('request', () => {
    if (ready) return
    ready = true

    // llms.txt — a Blog section of the live posts; none when there are none.
    on('llms:generate', async (event: H3Event, options: LlmsOptions) => {
      const posts = await livePosts(event)
      // The site's own `blog` section (its title and position) is kept; its Markdown links are not.
      const index = options.sections.findIndex(s => s.contentCollection === 'blog')
      const previous = index >= 0 ? options.sections[index] : undefined
      if (index >= 0) options.sections.splice(index, 1)
      if (!posts.length) return
      const raw = !!options.contentRawMarkdown && options.contentRawMarkdown.rewriteLLMSTxt !== false
      const base = (options.domain ?? '').replace(/\/+$/, '')
      options.sections.splice(index >= 0 ? index : options.sections.length, 0, {
        title: previous?.title || 'Blog',
        description: previous?.description,
        contentCollection: 'blog',
        links: posts.map(post => ({
          title: post.title,
          description: post.description,
          href: `${base}${raw ? `/raw${post.path}.md` : post.path}`,
        })),
      })
    })

    // llms-full.txt — each live post's body as Markdown, in the raw route's format.
    on('llms:generate:full', async (event: H3Event, _options: unknown, contents: string[]) => {
      for (const summary of await livePosts(event)) {
        const post = await findLivePost(event, summary.path).catch(() => null)
        if (!post) continue
        const body = (await stringifyMarkdown(decompressTree(post.body as Tree), {})) ?? ''
        contents.push(body.startsWith('# ') ? body : `# ${post.title}\n\n${post.description ? `> ${post.description}\n\n` : ''}${body}`)
      }
    })
  })

  // sitemap — add live posts (the dynamic /blog/:slug route is not enumerable from the page tree).
  on('sitemap:input', async (ctx: { urls: { loc: string }[], event?: H3Event }) => {
    if (!ctx.event) return
    const known = new Set(ctx.urls.map(u => u.loc))
    for (const post of await livePosts(ctx.event)) {
      if (!known.has(post.path)) ctx.urls.push({ loc: post.path, lastmod: post.updatedAt || post.publishAt } as { loc: string })
    }
  })
})
