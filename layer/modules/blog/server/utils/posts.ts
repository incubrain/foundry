import type { H3Event } from 'h3'
import source from '#foundry/content-source'
import { isLive, parsePublishAt } from '../../core/post.mjs'
import type { BlogPost, BlogPostSummary, BlogRuntimeConfig } from '../../runtime/types'

/**
 * Posts come from the site's content source (`foundry.content.source`, payload by
 * default). A source answers published posts only; liveness is decided HERE, in JS,
 * per request: `isLive(post, new Date())`. Never compare `publishAt` as strings: the
 * offset spellings ISO allows (`Z`, `+05:30`, none) do not sort, and a cached read is
 * the same for every request while "now" is not.
 */

export const blogConfig = (event: H3Event) =>
  useRuntimeConfig(event).public.foundryBlog as BlogRuntimeConfig

const stamp = (post: BlogPostSummary) => parsePublishAt(post.publishAt)?.getTime() ?? 0

/** Live posts, newest first. */
export async function queryLivePosts(event: H3Event, now = new Date()): Promise<BlogPostSummary[]> {
  const posts = await source.listPosts(event)
  return posts.filter(post => isLive(post, now)).sort((a, b) => stamp(b) - stamp(a))
}

/**
 * One post by path (`<prefix>/<slug>`), or null when it is missing or not live. Only a
 * path the list knows is fetched, so an unknown slug never reaches the source (or its cache).
 */
export async function findLivePost(event: H3Event, path: string, now = new Date()): Promise<BlogPost | null> {
  const prefix = `${blogConfig(event).prefix}/`
  if (!path.startsWith(prefix)) return null
  if (!(await queryLivePosts(event, now)).some(post => post.path === path)) return null
  const post = await source.getPost(event, path.slice(prefix.length))
  return post && isLive(post, now) ? post : null
}
