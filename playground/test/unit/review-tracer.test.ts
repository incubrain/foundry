// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { addPlugin, addVitePlugin } = vi.hoisted(() => ({ addPlugin: vi.fn(), addVitePlugin: vi.fn() }))
vi.mock('@nuxt/kit', () => ({ addPlugin, addVitePlugin, createResolver: () => ({ resolve: (p: string) => p }), defineNuxtModule: (def: unknown) => def }))

const review = (await import('@incubrain/foundry/modules/review/index')).default as unknown as {
  defaults: object
  setup: (options: object, nuxt: object) => Promise<void>
}
const run = (options: object) => review.setup(review.defaults, { options: { rootDir: '/site', runtimeConfig: { public: {} }, ...options } })

// product-validator-oc3.1: a comment needs the tracer for its line number. DevTools brings it, Polaris turns DevTools off.
describe('review module: the Vue tracer', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each([[false], [{ enabled: false }]])('adds it to the client build when DevTools is off (%o)', async (devtools) => {
    await run({ dev: true, devtools })
    expect(addVitePlugin).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'vite-plugin-vue-tracer' }), { server: false })
  })

  it.each([[true], [{ enabled: true }], [{}], [undefined]])('leaves it to DevTools otherwise (%o)', async (devtools) => {
    await run({ dev: true, devtools })
    expect(addVitePlugin).not.toHaveBeenCalled()
    expect(addPlugin).toHaveBeenCalled()
  })

  it('adds nothing to a build', async () => {
    await run({ dev: false, devtools: false })
    expect(addVitePlugin).not.toHaveBeenCalled()
    expect(addPlugin).not.toHaveBeenCalled()
  })
})
