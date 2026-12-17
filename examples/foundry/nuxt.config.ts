import { createResolver } from '@nuxt/kit'

const { resolve } = createResolver(import.meta.url)

const SITE_URL
  = process.env.NUXT_PUBLIC_SITE_URL || 'https://foundry.incubrain.org'

// The home page's own words (content/pages/index.md), for search engines and assistants.
const DESCRIPTION
  = 'Foundry is an open-source website for founders to start from. Make it the front door for you, your brand, your product or your service.'

// A variable axis besides weight, asked of Google Fonts for one family.
const axis = (tag: 'wdth' | 'opsz', min: number, max: number) => ({
  google: { experimental: { variableAxis: { [tag]: [[String(min), String(max)] as [string, string]] } } },
})

export default defineNuxtConfig({
  extends: ['@incubrain/foundry'],

  // nuxt-llms ships from the layer itself now (product-validator-m0f.9) —
  // this `llms` config below is a full override of the layer's defaults,
  // proving consumer config still wins.
  modules: ['nuxt-studio'],

  css: [resolve('./app/assets/css/site.css')],

  site: {
    name: 'Foundry',
    url: SITE_URL,
    description: DESCRIPTION,
  },

  // Light only: without the colour-mode module there is no switch, no dark class
  // and no colour-mode script in the page.
  ui: { colorMode: false },

  routeRules: {
    '/': { appLayout: 'landing' },
  },

  // The design's families, self-hosted by @nuxt/fonts (Nuxt UI's font loader).
  // `global` because the stylesheets name them through custom properties.
  fonts: {
    defaults: { styles: ['normal'] },
    families: [
      { name: 'Familjen Grotesk', provider: 'google', weights: ['400 700'], global: true },
      { name: 'Martian Mono', provider: 'google', weights: ['400 700'], global: true, providerOptions: axis('wdth', 75, 112.5) },
      // The four kinds of site the try-it sketches
      { name: 'Young Serif', provider: 'google', weights: [400], global: true },
      { name: 'Archivo', provider: 'google', weights: ['400 900'], global: true, providerOptions: axis('wdth', 62, 125) },
      { name: 'Onest', provider: 'google', weights: ['400 800'], global: true },
      { name: 'Bricolage Grotesque', provider: 'google', weights: ['400 800'], global: true, providerOptions: axis('opsz', 12, 96) },
    ],
  },

  // Scheduled blog: /blog + /blog/<slug>, posts live at their publishAt. The posts
  // come from content.fixture.json (the no-CMS fixture source).
  // The page copy and tag labels live in content/config/site.yml (`blog:`);
  // app/components/Blog{Post,Index}After.vue end every post and the list.
  foundry: {
    blog: {
      enabled: true,
      readTime: true,
      postImage: true,
      readingWidth: '680px',
      typography: true,
    },
    content: { source: 'fixture' },
  },

  llms: {
    domain: SITE_URL,
    title: 'Foundry',
    description: `${DESCRIPTION} The parts every site needs are there, already set up for search engines and AI assistants to find, so you spend your time on what only you can do.`,

    sections: [
      {
        title: 'Overview',
        description:
          'The whole of Foundry on one page: try it with your own words, how a visitor finds a site, what AI assistants read, the parts that record every press, and how to start.',
        contentCollection: 'pages',
        contentFilters: [{ field: 'path', operator: '=', value: '/' }],
      },
      // No Blog section here: the layer's blog module adds one with the live posts. Naming the
      // removed `blog` collection makes /llms.txt answer 404.
    ],

    notes: [
      'Open source, MIT license: https://github.com/incubrain/foundry',
      'Install: npm i @incubrain/foundry (Nuxt 4 layer)',
      'MCP tools available on Foundry sites: list-pages, get-page, what-changed',
      'Signal export: GET /api/_signals/export (bearer token, pull-based)',
      'Every signal row is classified human | agent | bot',
    ],
  },

  rss: {
    feeds: {},
  },

  studio: {
    route: '/_studio',
    repository: {
      provider: 'github',
      owner: 'incubrain',
      repo: 'foundry',
      branch: 'main',
      rootDir: resolve('./'),
      private: false,
    },
  },
})
