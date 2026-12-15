// A Vue error after first load must not replace the page (product-validator-yde).
//
// Nuxt shows its full-screen error page for Vue errors only while hydrating. After
// that it removes its handler, but only if `vueApp.config.errorHandler` is still its
// own function. errors.client.ts used to wrap that handler to record `vue_error`, so
// it was never removed and any failing click handler or late component turned the
// whole page into a 500. It now listens on `vue:error` and leaves the handler alone.

import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createPage, setup, url } from '@nuxt/test-utils/e2e'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  server: true,
  browser: true,
  dev: true,
})

interface Row { name: string, data?: { message?: string } }

describe('Vue errors after first load (product-validator-yde)', () => {
  it.each([
    ['throw-in-handler', 'thrown in a click handler'],
    ['mount-broken', 'thrown in a late component'],
  ])('%s keeps the page and records one vue_error', async (button, message) => {
    const page = await createPage(undefined, {})
    const rows: Row[] = []
    page.on('request', (request) => {
      if (request.url().includes('/api/_signals/ingest')) rows.push(...(request.postDataJSON()?.rows ?? []))
    })

    await page.goto(url('/render-vue-error'), { waitUntil: 'networkidle' })
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    const title = await page.title()

    await page.getByTestId(button).click()
    await expect.poll(() => rows.filter(row => row.name === 'vue_error').map(row => row.data?.message), { timeout: 15_000 })
      .toEqual([message])

    expect(await page.locator('h1').allTextContents()).toEqual(['Vue error fixture'])
    expect(await page.title()).toBe(title)
    await page.close()
  }, 60_000)
})
