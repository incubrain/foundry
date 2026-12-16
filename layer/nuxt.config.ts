import { join } from 'node:path'
import { createResolver, useNuxt } from '@nuxt/kit'
import { defineNuxtConfig } from 'nuxt/config'
import { ICON_LIBRARIES } from './shared/constants'
import { optionalModules } from './modules/kit/optional-modules'

const { resolve } = createResolver(import.meta.url)

const isCI = process.env.CI === 'true'
const ciPrerender = process.env.CI_PRERENDER === 'true'

export default defineNuxtConfig({
  modules: [
    resolve('./modules/config'),
    resolve('./modules/css'),
    resolve('./modules/ai-robots'),
    resolve('./modules/events'),
    resolve('./modules/review'),
    resolve('./modules/rss'),
    // Opt-in IndexNow ping on deploy — inert until `indexNow.key` /
    // NUXT_INDEX_NOW_KEY is set (product-validator-j9u.3).
    resolve('./modules/indexnow'),
    // Order matters: markdown-rewrite's Nitro middleware CLOSES the request for
    // a matched `.md`/`Accept: text/markdown` route, so it must stay after
    // ./modules/events — agent traffic has to reach the signal middleware first.
    resolve('./modules/markdown-rewrite'),
    () => {
      // Auto-register the consumer's app/assets/icons/ SVGs under the `custom:` prefix.
      // Drop SVG files in <consumer>/app/assets/icons/ and use them as `i-custom:<name>`.
      // Adopted from upstream docus #1288.
      const nuxt = useNuxt()
      nuxt.options.icon ||= {}
      nuxt.options.icon.customCollections ||= []
      nuxt.options.icon.customCollections.push({
        prefix: 'custom',
        dir: join(nuxt.options.srcDir, 'assets/icons'),
      })
    },
    () => {
      // Nuxt reloads the page for a crawler when a JS chunk is missing on first load.
      // Its only brake is sessionStorage, which Googlebot clears between loads, so a
      // page cached from before a deploy reloads without end. The guard in
      // app/plugins/keep-server-page.client.ts keeps the server's page instead.
      useNuxt().hook('app:resolve', (app) => {
        app.plugins = app.plugins.filter(plugin => !plugin.src.includes('chunk-reload-crawler'))
      })
    },
    '@nuxt/ui',
    '@nuxtjs/seo',
    '@nuxt/content',
    // Ships /llms.txt + /llms-full.txt with zero per-site config
    // (product-validator-m0f.9). @nuxt/content auto-populates `llms.sections`
    // from every page-type content collection as long as the consumer hasn't
    // declared their own sections — see modules/config.ts for the domain/
    // title/description defaults that make the module actually register its
    // routes (it silently no-ops without a `domain`).
    'nuxt-llms',
    // Blog (off unless `foundry.blog.enabled`). Must stay AFTER '@nuxt/content':
    // its `modules:done` hook takes `blog` out of Nuxt Content's raw route after
    // Nuxt Content sets `llms.contentRawMarkdown`. Its llms.txt / llms-full.txt
    // filter does not depend on this order: Nitro plugin order differs once the
    // layer is installed from npm, so the filter registers its hooks on the first
    // request (product-validator-m0s.45; `pnpm smoke:packed` pins it).
    // Content source (product-validator-0bj): where posts, and opted-in pages, come
    // from. Before the blog, which reads it through `#foundry/content-source`.
    resolve('./modules/content-source'),
    resolve('./modules/blog'),
    '@nuxt/image',
    '@nuxtjs/mcp-toolkit',
    '@vueuse/nuxt',
    // Not a layer dependency, and the dev tooling below is devDependencies only:
    // each loads only when the consumer has it installed (product-validator-bl0).
    optionalModules(['@nuxt/test-utils/module']),
  ],

  $development: {
    modules: [optionalModules(['@nuxt/eslint', '@compodium/nuxt', '@nuxt/hints'])],

    devtools: { enabled: true },

    runtimeConfig: {
      public: {
        debug: true,
      },
    },

    nitro: {
      debug: true,
    },

    // Console echo of every event — dev only. Live consumer sites must stay quiet.
    events: {
      debug: true,
    },
  },

  $production: {
    sourcemap: false,
    experimental: {
      payloadExtraction: false,
    },

    nitro: {
      prerender: {
        routes: ciPrerender ? ['/'] : [],
        crawlLinks: ciPrerender,
      },
    },
  },

  ssr: true,

  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    layoutTransition: { name: 'layout', mode: 'out-in' },
  },

  // app/assets/main.css is imported by ./modules/css into the single Tailwind entry.

  router: {
    options: {
      scrollBehaviorType: 'smooth',
    },
  },

  content: {
    experimental: { sqliteConnector: 'native' },
    build: {
      markdown: {
        highlight: {
          theme: {
            default: 'andromeeda',
            dark: 'github-dark',
          },
          langs: [
            'bash',
            'diff',
            'json',
            'js',
            'ts',
            'html',
            'css',
            'vue',
            'shell',
            'mdc',
            'md',
            'yaml',
          ],
        },
        remarkPlugins: {
          'remark-mdc': {
            options: {
              autoUnwrap: true,
            },
          },
        },
      },
    },
  },

  ui: {
    theme: {
      colors: [
        'primary',
        'secondary',
        'neutral',
        'info',
        'success',
        'warning',
        'error',
      ],
    },
  },

  runtimeConfig: {
    public: {
      debug: false, // true only under $development (above)
      siteUrl: '',
      siteId: '', // NUXT_PUBLIC_SITE_ID — stamped on every signal row (falls back to request host)
      signalEnv: '', // NUXT_PUBLIC_SIGNAL_ENV — override for the env:'local' debug marker (see events/AGENTS.md)
    },
    signalExportToken: '', // NUXT_SIGNAL_EXPORT_TOKEN — bearer token for GET /api/_signals/export
  },

  dir: {
    assets: resolve('./app/assets'),
  },

  alias: {
    '#constants': resolve('./shared/constants.ts'),
    '#navigation': resolve('./app/composables/useNavigation.ts'),
    '#search': resolve('./app/composables/useSearch.ts'),
  },

  experimental: {
    asyncContext: true,
    defaults: {
      nuxtLink: {
        externalRelAttribute: 'noopener noreferrer',
        prefetch: false,
        prefetchOn: { interaction: true },
        trailingSlash: 'remove',
      },
    },
  },

  compatibilityDate: '2026-01-20',

  nitro: {
    prerender: {
      crawlLinks: true,
      failOnError: isCI,
      autoSubfolderIndex: false,
      // Prefix matches. /mcp is the MCP endpoint (POST); a GET answers 405.
      ignore: ['/_ipx', '/mcp'],
    },
    compatibilityDate: {
      // Don't generate observability routes for now
      vercel: '2025-07-14',
    },
  },

  typescript: {
    tsConfig: {
      include: ['../test/**/*'],
    },
  },

  hooks: {
    'components:extend': (
      components: { pascalName: string, global?: boolean | 'sync' }[],
    ) => {
      const globals = components.filter((c: { pascalName: string }) =>
        ['UButton', 'UIcon'].includes(c.pascalName),
      )
      globals.forEach((c: { global?: boolean | 'sync' }) => (c.global = true))
    },
  },

  // robots.txt AI policy — answer engines always allowed (AI-answer visibility),
  // training crawlers a per-site call. Override `training: 'disallow'` in the
  // consumer's nuxt.config to keep a site out of training corpora.
  aiRobots: {
    training: 'allow',
  },

  // Signal capture — client events + errors → ring buffer → /api/_signals/export
  events: {
    signals: {
      enabled: true,
      // Sized for the always-on identity stream — see DEFAULT_SIGNAL_CAPACITY
      // in modules/events/server/utils/signal-buffer.ts for the arithmetic.
      capacity: 170_000,
      captureErrors: true,
    },
    debug: false, // echo is dev-only: `$development.events.debug`
  },

  icon: {
    serverBundle: {
      // Install individual @iconify-json/* packages (optional peer deps)
      // Override ICON_LIBRARIES in shared/constants.ts to use different icon sets
      collections: [...ICON_LIBRARIES],
    },
  },
  linkChecker: {
    failOnError: isCI,
    // /mcp is the MCP endpoint (POST); a GET there answers 405, which the
    // checker reports as a broken link on any page that names it.
    excludeLinks: ['/pdfs/**', '/mcp', '/mcp/**'],
  },
  seo: {
    redirectToCanonicalSiteUrl: true,
  },
})
