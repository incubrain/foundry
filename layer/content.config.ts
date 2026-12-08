import { directoryToURL, importModule, useNuxt } from '@nuxt/kit'
import { joinURL } from 'ufo'
import {
  basePageSchema,
  baseNavigationSchema,
  baseConfigSchema,
  baseFaqSchema,
  baseTeamSchema,
  contentSitemapField,
} from './content.collections'

const { options } = useNuxt()
const cwd = joinURL(options.rootDir, 'content')

// Search modulesDir as Nuxt does for modules, so this is the copy whose setup ran. A site can lock
// an older @nuxt/content; a static import would reach the layer's own copy, which has no validators.
const { defineContentConfig, defineCollection } = await importModule<typeof import('@nuxt/content')>('@nuxt/content', {
  url: options.modulesDir.map(dir => directoryToURL(dir.replace(/\/node_modules\/?$/, '/'))),
  interopDefault: false,
})

export default defineContentConfig({
  collections: {
    pages: defineCollection({
      type: 'page',
      source: [
        {
          include: 'pages/**/*.md',
          prefix: '/',
          cwd,
        },
      ],
      // `sitemap` opts the collection into @nuxtjs/sitemap's content source;
      // `onUrl` sets lastmod from frontmatter `updated ?? date`
      // (product-validator-j9u.3) — never the build time.
      schema: basePageSchema.extend({
        sitemap: contentSitemapField('pages'),
      }),
    }),

    // FAQ data
    faq: defineCollection({
      type: 'data',
      source: {
        include: 'faq/*.yml',
        cwd,
      },
      schema: baseFaqSchema,
    }),

    // Site configuration
    config: defineCollection({
      type: 'data',
      source: {
        include: 'config/site.yml',
        cwd,
      },
      schema: baseConfigSchema,
    }),

    navigation: defineCollection({
      type: 'data',
      source: {
        include: 'config/navigation.yml',
        cwd,
      },
      schema: baseNavigationSchema,
    }),

    team: defineCollection({
      type: 'data',
      source: {
        include: 'team/*.yml',
        cwd,
      },
      schema: baseTeamSchema,
    }),
  },
})
