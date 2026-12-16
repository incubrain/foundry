// A JS chunk that is gone on first load must not cost the visitor the page
// (product-validator-g65).
//
// Each deploy renames chunks, so HTML cached from before a deploy asks for files
// that no longer exist. Nuxt then replaced the server-rendered page with error.vue
// and the title became "500 - Failed to fetch dynamically imported module" — which
// Google indexed. `layer/app/plugins/keep-server-page.client.ts` keeps the page.
//
// Needs a production build: dev serves source modules, not chunks. Every chunk is
// blocked for a normal visitor and for Googlebot, because Nuxt treats crawlers
// differently: no error page, but a reload that only sessionStorage stops.

import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { createPage, setup, url } from '@nuxt/test-utils/e2e'

type Page = Awaited<ReturnType<typeof createPage>>

let manifest: Record<string, { file: string, isDynamicEntry?: boolean }> = {}

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  build: true,
  server: true,
  browser: true,
  dev: false,
  // A production build of the playground; the default 120 s is tight under load.
  setupTimeout: 300_000,
  nuxtConfig: {
    hooks: {
      'build:manifest': (built) => {
        manifest = built as typeof manifest
      },
    },
  },
})

const GOOGLEBOT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/130.0.0.0 Safari/537.36'

const CHUNKS = [
  { kind: 'page', route: '/render-article', source: 'layer/app/pages/[...slug].vue' },
  { kind: 'layout', route: '/render-article', source: 'layer/app/layouts/article.vue' },
  { kind: 'content component', route: '/render-content-component', source: 'layer/app/components/content/StatGroup.vue' },
]
const VISITORS = [
  { visitor: 'visitor', userAgent: undefined },
  { visitor: 'Googlebot', userAgent: GOOGLEBOT },
]
const CASES = CHUNKS.flatMap(chunk => VISITORS.map(visitor => ({ ...chunk, ...visitor })))

/** The built file for a source file, and proof that it is a chunk of its own. */
function chunkFor(source: string): string {
  const entry = Object.entries(manifest).find(([key]) => key.endsWith(source))?.[1]
  expect(entry, `${source} is not in the client manifest`).toBeDefined()
  expect(entry!.isDynamicEntry, `${source} no longer has a chunk of its own`).toBe(true)
  return entry!.file
}

const readPage = (page: Page) =>
  page.evaluate(() => ({
    title: document.title,
    h1: document.querySelector('h1')?.textContent?.trim(),
    text: document.querySelector('#__nuxt')?.textContent,
  }))

/** What the server sent: the same route with JavaScript off. */
async function serverPage(route: string, userAgent?: string) {
  const page = await createPage(route, { javaScriptEnabled: false, userAgent })
  const content = await readPage(page)
  await page.close()
  return content
}

/** Signal names the page sent. The queue flushes when the page is left. */
function captureSignals(page: Page): Set<string> {
  const names = new Set<string>()
  page.on('request', (request) => {
    for (const [, name] of (request.postData() ?? '').matchAll(/"name":"(\w+)"/g)) names.add(name!)
  })
  return names
}

describe('missing JS chunk on first load (product-validator-g65)', () => {
  beforeAll(() => {
    expect(Object.keys(manifest).length, 'build:manifest did not run').toBeGreaterThan(0)
  })

  it.each(CASES)('keeps the server page for a $visitor when the $kind chunk is missing', async ({ route, source, userAgent }) => {
    const file = chunkFor(source)
    const served = await serverPage(route, userAgent)
    expect(served.h1, `${route} needs an h1 to compare`).toBeTruthy()

    const page = await createPage(undefined, { userAgent })
    const signals = captureSignals(page)
    let loads = 0
    page.on('request', (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) loads++
    })
    // Googlebot starts every load with empty storage.
    await page.addInitScript(() => sessionStorage.clear())
    let blocked = 0
    await page.route(`**/${file}`, (request) => {
      blocked++
      return request.fulfill({ status: 404, body: '' })
    })

    await page.goto(url(route), { waitUntil: 'networkidle' })
    // Error page, head update and reload all come after the failed request.
    await page.waitForTimeout(1000)

    expect(blocked, `${file} was never requested`).toBeGreaterThan(0)
    expect(loads, 'the page reloaded itself').toBe(1)
    expect(await readPage(page)).toEqual(served)

    await page.goto('about:blank')
    expect([...signals], 'the failure must reach signal capture').toContain('chunk_error')
    await page.close()
  })

  it('still takes over the page when every chunk loads', async () => {
    const page = await createPage('/render-article')
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    await page.close()
  })
})
