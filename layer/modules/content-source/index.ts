import { existsSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'pathe'
import { addServerHandler, addServerPlugin, addTypeTemplate, createResolver, defineNuxtModule, extendPages } from '@nuxt/kit'
import { defu } from 'defu'
import { BLOCK_COMPONENTS } from './runtime/block-components'
import type { ContentSourceModuleOptions, ContentSourceRuntimeConfig } from './runtime/types'

// Where a site's posts (and, opted in, its pages) come from (product-validator-0bj).
// Resolves `foundry.content.source` to a folder, points `#foundry/content-source` at its
// `server.ts`, and adds the routes every source shares: the secret preview page and its
// data endpoint, live preview, and the CMS publish hook. Does nothing unless something
// reads the source (the blog, or `foundry.content.pages`).

const DEFAULTS = {
  source: 'payload',
  fixture: 'content.fixture.json',
  pages: false,
  preview: '/preview',
  previewParents: [] as string[],
}
const BUILT_IN = ['payload', 'fixture']
const SERVER_ENTRY = ['server.ts', 'server.mjs', 'server.js']

export default defineNuxtModule<ContentSourceModuleOptions>({
  meta: {
    name: 'foundry-content-source',
    configKey: 'foundry',
    compatibility: { nuxt: '>=4.0.0' },
  },

  defaults: { content: DEFAULTS },

  setup(options, nuxt) {
    const content = { ...DEFAULTS, ...options.content }
    const blog = (nuxt.options as { foundry?: { blog?: { enabled?: boolean } } }).foundry?.blog?.enabled === true
    const resolver = createResolver(import.meta.url)
    addTypeTemplate({
      filename: 'types/foundry-content-source.d.ts',
      getContents: () => [
        `declare module '#foundry/content-source' {`,
        `  const source: import('${resolver.resolve('./runtime/types')}').ContentSource`,
        `  export default source`,
        `}`,
        `declare module '#foundry/content-components' {\n  const names: string[]\n  export default names\n}`,
        content.source === 'fixture' ? `declare module '#foundry/content-fixture' {\n  const data: import('${resolver.resolve('./sources/fixture/types')}').ContentFixture\n  export default data\n}` : '',
      ].join('\n'),
    }, { nitro: true, nuxt: true })

    // The site's own `components/content/*` (set by `components:extend` below), which a CMS
    // page may name besides BLOCK_COMPONENTS. Lazy: Nitro reads it when it bundles.
    const siteComponents = new Set<string>()
    nuxt.hook('nitro:config', (config) => {
      config.virtual ||= {}
      config.virtual['#foundry/content-components'] = () => `export default ${JSON.stringify([...siteComponents])}`
    })

    // Layer server code imports the source on every site; with no reader on it is `none`.
    if (!blog && !content.pages) {
      nuxt.options.nitro.alias = defu(nuxt.options.nitro.alias, {
        '#foundry/content-source': resolver.resolve('./sources/none/server.ts'),
      })
      return
    }

    const { rootDir } = nuxt.options
    const folder = BUILT_IN.includes(content.source)
      ? resolver.resolve(`./sources/${content.source}`)
      : isAbsolute(content.source) ? content.source : resolve(rootDir, content.source)
    const entry = SERVER_ENTRY.map(file => join(folder, file)).find(existsSync)
    if (!entry) {
      throw new Error(`[foundry-content] foundry.content.source "${content.source}": expected ${join(folder, 'server.ts')} (a default export from defineContentSource)`)
    }

    const preview = `/${content.preview.replace(/^\/+|\/+$/g, '')}`
    const runtime: ContentSourceRuntimeConfig = {
      source: content.source,
      pages: content.pages,
      preview,
      livePreview: content.source === 'payload',
      previewParents: content.previewParents,
    }
    nuxt.options.runtimeConfig.public.foundryContent = runtime

    nuxt.options.nitro.alias = defu(nuxt.options.nitro.alias, {
      '#foundry/content-source': entry,
    })
    if (content.source === 'fixture') {
      const data = resolve(rootDir, content.fixture)
      if (!existsSync(data)) throw new Error(`[foundry-content] the fixture source reads ${data}, which does not exist (foundry.content.fixture)`)
      nuxt.options.nitro.alias['#foundry/content-fixture'] = data
    }

    if (content.source === 'payload') {
      // Server-only; each key maps to the NUXT_* variable beside it. Same names
      // drewmacgibbon.com and AstronEra used, so an upgrading site changes no env.
      nuxt.options.runtimeConfig.payload = defu(nuxt.options.runtimeConfig.payload as object, {
        url: '', // NUXT_PAYLOAD_URL
        apiKey: '', // NUXT_PAYLOAD_API_KEY: the tenant's reader key (drafts in preview only)
        tenant: '', // NUXT_PAYLOAD_TENANT
        livePreviewUrl: '', // NUXT_PAYLOAD_LIVE_PREVIEW_URL: origin the admin frame posts from; empty = url
      })
      // = the CMS's tenant secret: authenticates the publish hook, verifies preview links.
      nuxt.options.runtimeConfig.revalidateSecret ??= '' // NUXT_REVALIDATE_SECRET
      // CMS media are absolute URLs on the CMS host; listing it lets NuxtImg resize them.
      // Build-time, so a CMS move needs a rebuild.
      const cms = process.env.NUXT_PAYLOAD_URL
      const image = (nuxt.options as { image?: { domains?: string[] } }).image
      if (cms && image) image.domains = [...new Set([...(image.domains ?? []), new URL(cms).host])]
    }

    // Shared routes. The preview pages themselves are added by their readers (blog, pages).
    addServerHandler({ route: '/api/_foundry/content/preview', method: 'get', handler: resolver.resolve('./server/api/preview.get.ts') })
    addServerHandler({ route: '/api/_foundry/content/live/:collection/:id', method: 'post', handler: resolver.resolve('./server/api/live.post.ts') })
    // CMS contract §6 path: tenants' revalidateUrl already points here.
    addServerHandler({ route: '/api/cms/revalidate', method: 'post', handler: resolver.resolve('./server/api/revalidate.post.ts') })

    if (blog) {
      extendPages((pages) => {
        pages.push({ name: 'foundry-content-preview-post', path: `${preview}/posts/:slug`, file: resolver.resolve('./runtime/pages/PostPreview.vue') })
      })
    }

    if (content.pages) {
      // llms.txt, llms-full.txt and the sitemap list the source's pages (./server/plugins/discovery.ts).
      // Pages change between deploys, so the two llms files are rendered per request, not baked.
      addServerPlugin(resolver.resolve('./server/plugins/discovery.ts'))
      const LLMS = /^\/llms(-full)?\.txt$/
      nuxt.hook('nitro:config', (config) => {
        config.prerender ||= {}
        config.prerender.ignore = [...(config.prerender.ignore ?? []), LLMS]
        config.prerender.routes = (config.prerender.routes ?? []).filter(route => !LLMS.test(route ?? ''))
      })
      nuxt.hook('prerender:routes', ({ routes }) => {
        routes.delete('/llms.txt')
        routes.delete('/llms-full.txt')
      })
      // ContentRenderer finds a component by what the Markdown it has seen uses. A page that
      // only a source holds names components no Markdown mentions, so register the blocks'
      // components, and the site's own `components/content/*`, globally.
      const named = new Set([...Object.values(BLOCK_COMPONENTS), 'NuxtImg'])
      nuxt.hook('components:extend', (components) => {
        for (const component of components as { pascalName: string, filePath: string, global?: boolean | 'sync' }[]) {
          const own = /[\\/]components[\\/]content[\\/]/.test(component.filePath)
          if (own) siteComponents.add(component.pascalName)
          if (named.has(component.pascalName) || own) component.global = true
        }
      })
      extendPages((pages) => {
        pages.push({ name: 'foundry-content-preview-page', path: `${preview}/pages/:slug(.*)*`, file: resolver.resolve('./runtime/pages/PagePreview.vue') })
      })
    }

    // Drafts: never indexed, cached, prerendered or in the sitemap. `robots: false`
    // gives a noindex meta (@nuxtjs/robots); the header is set here so it holds without it.
    nuxt.options.routeRules = defu(nuxt.options.routeRules, {
      [`${preview}/**`]: { robots: false, prerender: false, headers: { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' } },
    })
    const sitemap = (nuxt.options as { sitemap?: { exclude?: (string | RegExp)[] } }).sitemap
    if (sitemap) sitemap.exclude = [...(sitemap.exclude ?? []), `${preview}/**`]
  },
})

export type { ContentBlock, ContentPage, ContentPageSummary, ContentSource, ContentSourceOptions, RevalidateResult } from './runtime/types'
export { defineContentSource } from './runtime/types'
