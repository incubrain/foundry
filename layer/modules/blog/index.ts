import {
  addComponent,
  addImports,
  addServerHandler,
  addServerPlugin,
  createResolver,
  defineNuxtModule,
  extendPages,
} from '@nuxt/kit'
import { defu } from 'defu'
import { readMinutes } from './core/post.mjs'
import type { BlogModuleOptions, BlogRuntimeConfig } from './runtime/types'

const DEFAULTS = {
  enabled: false,
  prefix: '/blog',
  title: 'Blog',
  readTime: false,
  postImage: false,
  readingWidth: '',
  typography: false,
}

export default defineNuxtModule<BlogModuleOptions>({
  meta: {
    name: 'foundry-blog',
    configKey: 'foundry',
    compatibility: { nuxt: '>=4.0.0' },
  },

  defaults: { blog: DEFAULTS },

  setup(options, nuxt) {
    const blog = { ...DEFAULTS, ...options.blog }
    if (!blog.enabled) return

    const resolver = createResolver(import.meta.url)
    const prefix = `/${blog.prefix.replace(/^\/+|\/+$/g, '')}`
    const { title, readTime, postImage, readingWidth, typography } = blog
    const runtime: BlogRuntimeConfig = { prefix, title, readTime, postImage, readingWidth, typography }
    nuxt.options.runtimeConfig.public.foundryBlog = runtime

    // Read time, once per post at build (the list endpoint never loads bodies).
    // A `readTime` the post sets itself wins.
    nuxt.hook('content:file:afterParse', ({ file, content, collection }) => {
      if (collection.name === 'blog') content.readTime ??= readMinutes(file.body)
    })

    // Pages: the list and one post. More specific than the catch-all, so they win.
    extendPages((pages) => {
      pages.push(
        { name: 'foundry-blog', path: prefix, file: resolver.resolve('./runtime/pages/BlogIndex.vue') },
        { name: 'foundry-blog-post', path: `${prefix}/:slug`, file: resolver.resolve('./runtime/pages/BlogPost.vue') },
      )
    })
    addImports([
      { name: 'useBlogPosts', from: resolver.resolve('./runtime/composables/useBlogPosts') },
      { name: 'useBlogPost', from: resolver.resolve('./runtime/composables/useBlogPosts') },
      { name: 'useBlogSeo', from: resolver.resolve('./runtime/composables/useBlogSeo') },
    ])
    // Extension points: empty by default. A site ends every post (or the list)
    // with its own markup by defining a component of the same name; any app or
    // layer component outranks priority -1.
    for (const name of ['BlogPostAfter', 'BlogIndexAfter']) {
      addComponent({ name, filePath: resolver.resolve(`./runtime/components/${name}.vue`), priority: -1 })
    }

    // Server: data endpoints, the feed, raw markdown, the content guard, and the llms/sitemap filter.
    addServerHandler({ route: '/api/_foundry/blog/posts', method: 'get', handler: resolver.resolve('./server/api/posts.get.ts') })
    addServerHandler({ route: '/api/_foundry/blog/post', method: 'get', handler: resolver.resolve('./server/api/post.get.ts') })
    addServerHandler({ route: `${prefix}/rss.xml`, method: 'get', handler: resolver.resolve('./server/routes/rss.xml.get.ts') })
    addServerHandler({ route: `/raw${prefix}/**`, method: 'get', handler: resolver.resolve('./server/routes/raw.md.get.ts') })
    addServerHandler({ middleware: true, handler: resolver.resolve('./server/middleware/content-guard.ts') })
    addServerPlugin(resolver.resolve('./server/plugins/discovery.ts'))

    // Nuxt Content's raw-markdown route would serve every blog row, scheduled ones
    // included; take the collection out of it (./server/routes/raw.md.get.ts serves
    // live posts instead). Its own `modules:done` hook normalises the option first.
    nuxt.hook('modules:done', () => {
      const raw = (nuxt.options as { llms?: { contentRawMarkdown?: false | { excludeCollections?: string[] } } }).llms?.contentRawMarkdown
      if (raw) raw.excludeCollections = [...new Set([...(raw.excludeCollections ?? []), 'blog'])]
    })

    // Render-time scheduling: a post goes live between deploys, so these routes
    // must never be baked into static HTML (the layer prerenders with
    // crawlLinks in CI) nor held by a cache past the request. `/raw<prefix>/**`
    // (the raw-markdown route above) is linked from llms.txt; a post baked
    // there would go stale, and a prerender 404 would fail a CI build.
    const rule = {
      prerender: false,
      headers: { 'cache-control': 'public, max-age=0, must-revalidate' },
    }
    nuxt.options.routeRules = defu(nuxt.options.routeRules, {
      [prefix]: rule,
      [`${prefix}/**`]: rule,
      [`/raw${prefix}/**`]: { prerender: false },
    })
    const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    nuxt.options.nitro.prerender ||= {}
    nuxt.options.nitro.prerender.ignore = [
      ...(nuxt.options.nitro.prerender.ignore || []),
      new RegExp(`^(/raw)?${escaped}(/|$)`),
      // Nuxt Content marks every collection's SQL dump `prerender: true`; a baked
      // blog dump would sit in .output/public, served before any middleware runs.
      /^\/__nuxt_content\/blog\//,
    ]
  },
})

export type { BlogCopy, BlogModuleOptions, BlogOptions, BlogPost, BlogPostSummary } from './runtime/types'
