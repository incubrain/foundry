import { createError } from 'h3'
import type { H3Event } from 'h3'
import data from '#foundry/content-fixture'
import { readMinutes } from '../../../blog/core/post.mjs'
import type { BlogPost, BlogPostSummary, BlogRuntimeConfig } from '../../../blog/runtime/types'
import { defineContentSource } from '../../runtime/types'
import { htmlText, htmlToMinimark } from '../../runtime/server/html'
import type { ContentPage, ContentPageSummary } from '../../runtime/types'
import type { FixturePage, FixturePost } from './types'

// The no-CMS source: posts come from the site's `content.fixture.json`. Tests, the
// example app and a site before it has a CMS use it. Drafts are served only to the
// preview link, which takes the fixed token below.
const PREVIEW_TOKEN = 'fixture-preview'

const posts = (): FixturePost[] => data.posts ?? []

function summary(event: H3Event, post: FixturePost): BlogPostSummary {
  const { prefix } = useRuntimeConfig(event).public.foundryBlog as BlogRuntimeConfig
  return {
    path: `${prefix}/${post.slug}`,
    title: post.title,
    description: post.description,
    publishAt: post.publishAt,
    updatedAt: post.updatedAt,
    ...(post.revisedAt ? { revisedAt: post.revisedAt } : {}),
    canonical: post.canonical,
    author: post.author,
    tags: post.tags,
    image: post.image,
    readTime: readMinutes(htmlText(post.html)),
  }
}

const pages = (): FixturePage[] => data.pages ?? []
const isHome = (slug: string) => slug === '' || slug === 'home'
const pagePath = (page: FixturePage) => (isHome(page.slug) ? '/' : `/${page.slug}`)
const toPage = (page: FixturePage): ContentPage => ({
  path: pagePath(page),
  title: page.title,
  description: page.description,
  updatedAt: page.updatedAt,
  hero: page.hero === true,
  appLayout: page.appLayout,
  blocks: page.blocks,
})
const toPageSummary = ({ blocks: _blocks, hero: _hero, appLayout: _layout, ...summary }: ContentPage): ContentPageSummary => summary
/** The page at a site slug; `/home` is not a URL (the home page is `/`), except in a preview link. */
function pageAt(slug: string, preview: boolean) {
  const path = slug === '' || (preview && slug === 'home') ? '/' : `/${slug}`
  return pages().find(p => (preview || !p.draft) && pagePath(p) === path)
}

const full = (event: H3Event, post: FixturePost): BlogPost => ({
  ...summary(event, post),
  body: htmlToMinimark(post.html),
  ...(post.revisions?.length ? { revisions: post.revisions } : {}),
  ...(post.firstVersion ? { firstVersion: htmlToMinimark(post.firstVersion) } : {}),
})

export default defineContentSource({
  name: 'fixture',

  async listPosts(event) {
    return posts().filter(post => !post.draft).map(post => summary(event, post))
  },

  async getPost(event, slug) {
    const post = posts().find(p => p.slug === slug && !p.draft)
    return post ? full(event, post) : null
  },

  async previewPost(event, slug, query) {
    if (query.token !== PREVIEW_TOKEN) {
      throw createError({ statusCode: 403, statusMessage: 'Draft read refused: the fixture source needs ?token=fixture-preview' })
    }
    const post = posts().find(p => p.slug === slug)
    return post ? full(event, post) : null
  },

  async getPage(_event, slug) {
    const page = pageAt(slug, false)
    return page ? toPage(page) : null
  },

  async listPages() {
    return pages().filter(page => !page.draft).map(page => toPageSummary(toPage(page)))
  },

  async previewPage(_event, slug, query) {
    if (query.token !== PREVIEW_TOKEN) {
      throw createError({ statusCode: 403, statusMessage: 'Draft read refused: the fixture source needs ?token=fixture-preview' })
    }
    const page = pageAt(slug, true)
    return page ? toPage(page) : null
  },

  async revalidate() {
    return { revalidated: false, keys: [], reason: 'fixture source caches nothing' }
  },
})
