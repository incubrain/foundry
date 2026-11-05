import { AsyncLocalStorage } from 'node:async_hooks'
import { afterEach, describe, expect, it, vi } from 'vitest'

// The plugin file relies on Nitro's `defineNitroPlugin` auto-import; hand back the callback.
vi.stubGlobal('defineNitroPlugin', (plugin: () => void) => plugin)
const { default: installAsyncLocalStorage } = await import(
  '@incubrain/foundry/server/plugins/async-local-storage'
) as { default: () => void }

const g = globalThis as { AsyncLocalStorage?: unknown }
const original = g.AsyncLocalStorage

afterEach(() => {
  if (original === undefined) delete g.AsyncLocalStorage
  else g.AsyncLocalStorage = original
})

describe('async-local-storage nitro plugin (product-validator-m0s.41)', () => {
  it('installs node:async_hooks AsyncLocalStorage when the global is missing', () => {
    delete g.AsyncLocalStorage
    installAsyncLocalStorage()
    expect(g.AsyncLocalStorage).toBe(AsyncLocalStorage)
  })

  it('leaves an AsyncLocalStorage that something else installed alone', () => {
    const other = function Other() {}
    g.AsyncLocalStorage = other
    installAsyncLocalStorage()
    expect(g.AsyncLocalStorage).toBe(other)
  })
})
