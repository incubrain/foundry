// @vitest-environment node
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Nuxt } from 'nuxt/schema'

const { installModule } = vi.hoisted(() => ({ installModule: vi.fn() }))
vi.mock('@nuxt/kit', () => ({ installModule }))

const { optionalModules } = await import('@incubrain/foundry/modules/kit/optional-modules')

const nuxtWith = (modulesDir: string[]) => ({ options: { modulesDir } }) as unknown as Nuxt
const NAMES = ['@nuxt/eslint', '@compodium/nuxt', '@nuxt/hints', '@nuxt/test-utils/module']

// product-validator-bl0: a consumer that installs only @incubrain/foundry + nuxt has
// none of the layer's dev tooling, and `nuxt dev` must still start.
describe('optionalModules', () => {
  beforeEach(() => installModule.mockReset())

  it('installs nothing the consumer cannot resolve', async () => {
    const bare = mkdtempSync(join(tmpdir(), 'foundry-consumer-'))
    await optionalModules(NAMES)({}, nuxtWith([join(bare, 'node_modules')]))
    expect(installModule).not.toHaveBeenCalled()
  })

  it('installs each module that resolves, in order', async () => {
    const workspace = resolve(__dirname, '../../../node_modules')
    const nuxt = nuxtWith([workspace])
    await optionalModules(NAMES)({}, nuxt)
    expect(installModule.mock.calls.map(([name]) => name)).toEqual(NAMES)
    expect(installModule).toHaveBeenCalledWith('@nuxt/eslint', {}, nuxt)
  })
})
