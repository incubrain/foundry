// @vitest-environment node
//
// audit (perf): product-validator-2su.13 root cause.
//
// @nuxt/content registers `/__nuxt_content/<name>/query` ONLY for collections the site
// defines (module.mjs: `manifest.collections.forEach(c => handlers.push({ route:
// `/__nuxt_content/${c.name}/query` }))`). A query for any other collection name is an
// internal `event.$fetch` that matches no server handler, so it falls through to the
// Nuxt SSR catch-all. That render runs app.vue again, which queries `config` again, which
// renders again ... an unbounded self-fetch recursion that holds every pending render in
// memory until the Nitro worker hits its heap limit.
//
// The published package does NOT ship `layer/content.config.ts` (it is not in
// package.json `files`), yet the layer queries `config` (app.vue), `navigation`
// (useNavigation) and `pages` (the catch-all's /api/_foundry/content/page) on every
// render. A consumer with no content.config.ts, or one that defines only `blog` (like
// the audit fixture), therefore OOMs on its first page request — in `nuxt dev` and in a
// production build alike. Repro + bisection table: findings/perf.md, PERF-2.
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const LAYER = fileURLToPath(new URL('../../../../layer/', import.meta.url))
const pkg = JSON.parse(readFileSync(join(LAYER, 'package.json'), 'utf8')) as { files: string[] }

/** Collections the layer queries during every SSR render of a page. */
const ALWAYS_QUERIED = ['config', 'navigation', 'pages'] as const

function shippedFiles(): string[] {
  const out: string[] = []
  const walk = (rel: string) => {
    const abs = join(LAYER, rel)
    if (!existsSync(abs)) return
    if (statSync(abs).isDirectory()) {
      for (const entry of readdirSync(abs)) {
        if (entry !== 'node_modules') walk(join(rel, entry))
      }
    }
    else out.push(rel)
  }
  for (const entry of pkg.files) walk(entry)
  return out
}

describe('perf audit: an undefined content collection must not recurse into the SSR renderer', () => {
  it('the layer queries config, navigation and pages on every render (precondition)', () => {
    const appVue = readFileSync(join(LAYER, 'app/app.vue'), 'utf8')
    const nav = readFileSync(join(LAYER, 'app/composables/useNavigation.ts'), 'utf8')
    const page = readFileSync(join(LAYER, 'app/composables/useContentPage.ts'), 'utf8')
    expect(appVue).toMatch(/queryCollection\('config'\)/)
    expect(nav).toMatch(/queryCollection\('navigation'\)/)
    expect(page).toMatch(/\/api\/_foundry\/content\/page/)
  })

  // audit: Undefined content collection recurses into the SSR renderer until the heap is exhausted (2su.13) — remove .fails when fixed
  it.fails('the published package either defines those collections or answers unknown /__nuxt_content/* queries without rendering', () => {
    const files = shippedFiles()

    // Fix A: ship a content.config.ts that defines every always-queried collection.
    const shippedConfig = files.find(f => /^content\.config\.(?:ts|mjs|js)$/.test(f))
    const definesAll = !!shippedConfig && ALWAYS_QUERIED.every(name =>
      new RegExp(`\\b${name}\\s*:\\s*defineCollection`).test(readFileSync(join(LAYER, shippedConfig), 'utf8')))

    // Fix B: a shipped catch-all for `/__nuxt_content/<any collection>/query` (a route file
    // under `__nuxt_content/[…]/` or a handler registered on a param/wildcard route) that
    // answers 404 instead of letting it reach the renderer. A guard for one named collection
    // (e.g. the blog's) does not count.
    const catchAllRoute = /__nuxt_content\/(?:\[[^\]]+\]|:\w+|\*\*?)\/query/
    const guardsUnknown = files
      .filter(f => /^(?:server|modules\/[^/]+\/server)\//.test(f) || /^modules\/[^/]+\/index\.ts$/.test(f))
      .some(f => catchAllRoute.test(f) || catchAllRoute.test(readFileSync(join(LAYER, f), 'utf8')))

    expect(definesAll || guardsUnknown).toBe(true)
  })
})
