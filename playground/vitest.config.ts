import { resolve } from 'node:path'
import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  resolve: {
    // The blog's server code reads posts through `#foundry/content-source`, which the
    // content-source module aliases per site. Unit tests run the real fixture source
    // over the blog-liveness fixture's posts.
    alias: {
      '#foundry/content-source': resolve(__dirname, '../layer/modules/content-source/sources/fixture/server.ts'),
      '#foundry/content-components': resolve(__dirname, './test/fixtures/content-components.ts'),
      '#foundry/content-fixture': resolve(__dirname, './test/fixtures/blog/content.fixture.json'),
      // Nuxt Content aliases this per server at build time (its module.mjs, `resolveServerVariant`).
      '#content/server-fetch': resolve(__dirname, '../layer/node_modules/@nuxt/content/dist/runtime/internal/server-fetch.js'),
      // pnpm can install the same @nuxt/kit version twice (one copy per peer set). `vi.mock('@nuxt/kit')`
      // only works if the test and the layer load one copy: the layer's.
      '@nuxt/kit': resolve(__dirname, '../layer/node_modules/@nuxt/kit'),
    },
  },
  test: {
    name: 'playground',
    environment: 'nuxt',
    globals: true,
    include: ['test/**/*.{test,spec}.ts'],
    exclude: ['test/e2e/**', 'node_modules/**'],
    environmentOptions: {
      nuxt: {
        rootDir: resolve(__dirname, './'),
        domEnvironment: 'happy-dom',
      },
    },
  },
})
