import { createError, defineEventHandler, getRouterParam, setHeader } from 'h3'
import { decompressTree } from '@nuxt/content/runtime'
import { stringifyMarkdown } from '@nuxtjs/mdc/runtime'
import { blogConfig, findLivePost } from '../utils/posts'

type Tree = Parameters<typeof decompressTree>[0]

// GET /raw<prefix>/<slug>.md — a live post as markdown, for agents (llms.txt links here).
// Nuxt Content's own /raw route skips the blog collection (see ../../index.ts), so this
// is the only raw source for posts. The post is looked up through the liveness filter,
// so every spelling the router resolves here (encoded, trailing slash) meets the same check.
export default defineEventHandler(async (event) => {
  const file = getRouterParam(event, '_') ?? ''
  const post = file.endsWith('.md') ? await findLivePost(event, `${blogConfig(event).prefix}/${file.slice(0, -3)}`) : null
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Page not found' })

  setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
  const body = (await stringifyMarkdown(decompressTree(post.body as Tree), {})) ?? ''
  // Same shape as Nuxt Content's raw route: a body without its own h1 gets the title.
  return body.startsWith('# ') ? body : `# ${post.title}\n\n${post.description ? `> ${post.description}\n\n` : ''}${body}`
})
