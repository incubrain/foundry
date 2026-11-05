// @vitest-environment nuxt
//
// audit (perf): app.vue calls useSearch() on every page, and useSearch() starts a
// `useLazyAsyncData(..., { server: false })` that runs `queryCollectionSearchSections`
// immediately after mount. On the client that query boots Nuxt Content's browser
// database: every first page view downloads `sqlite3.wasm` (864,752 B raw, ~391 KB gzip)
// plus `/__nuxt_content/pages/sql_dump.txt`, only to prefill a search palette the visitor
// has not opened. Measured with playwright: findings/perf.md, PERF-2.
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useSearch } from '@incubrain/foundry/app/composables/useSearch'

const { searchSections } = vi.hoisted(() => ({
  searchSections: vi.fn(() => ({ where: () => Promise.resolve([]) })),
}))
mockNuxtImport('queryCollectionSearchSections', () => searchSections)

describe('perf audit: the search index loads on demand', () => {
  // audit: Search index (sqlite3.wasm + sql_dump) downloads on every page load — remove .fails when fixed
  it.fails('useSearch() does not query the client content database before the palette is opened', async () => {
    await useSearch()
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(searchSections).not.toHaveBeenCalled()
  })
})
