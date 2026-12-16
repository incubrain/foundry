// @vitest-environment node
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The CMS publish hook on the payload source: one hook per tenant, so it clears the source's
// own cached reads and any a site caches for another collection under the same key shape.
const { SECRET } = vi.hoisted(() => ({ SECRET: 's'.repeat(32) }))
const base = 'nitro:functions:cms:'
let keys: string[]
let call: { secret?: string, body: unknown }

mockNuxtImport('useRuntimeConfig', () => () => ({ revalidateSecret: SECRET, payload: { url: 'http://cms.test', tenant: 'acme', apiKey: '' } }))
vi.stubGlobal('defineCachedFunction', (fn: unknown) => fn)
vi.stubGlobal('getHeader', () => call.secret)
vi.stubGlobal('readBody', () => Promise.resolve(call.body))
vi.stubGlobal('useStorage', () => ({
  getKeys: () => Promise.resolve(keys),
  removeItem: (key: string) => {
    keys = keys.filter(k => k !== key)
    return Promise.resolve()
  },
}))
afterAll(() => {
  vi.unstubAllGlobals()
})

const source = (await import('../../../layer/modules/content-source/sources/payload/server')).default
const publish = (body: unknown, secret = SECRET) => {
  call = { secret, body }
  return source.revalidate!({} as never)
}

describe('payload source: the publish hook', () => {
  beforeEach(() => {
    keys = ['posts__list__a', 'posts__s_first_light__b', 'posts__s_other__c', 'thoughts__list__d'].map(k => `${base}${k}.json`)
  })

  it('clears a post and the post lists, nothing else', async () => {
    const result = await publish({ collection: 'posts', slug: 'first-light', tenant: 'acme' })
    expect(result).toEqual({ revalidated: true, keys: [`${base}posts__list__a.json`, `${base}posts__s_first_light__b.json`] })
    expect(keys).toEqual([`${base}posts__s_other__c.json`, `${base}thoughts__list__d.json`])
  })

  it('clears a collection the site reads and caches itself', async () => {
    expect(await publish({ collection: 'thoughts', slug: 't-1', tenant: 'acme' }))
      .toEqual({ revalidated: true, keys: [`${base}thoughts__list__d.json`] })
  })

  it('touches nothing for another tenant, a malformed body or a wrong secret', async () => {
    const before = [...keys]
    expect(await publish({ collection: 'posts', slug: 'first-light', tenant: 'evil' })).toMatchObject({ revalidated: false })
    for (const collection of [undefined, '', '../posts', 'po:sts', 7])
      expect(await publish({ collection, slug: 'x', tenant: 'acme' })).toMatchObject({ revalidated: false, keys: [] })
    expect(await publish({ collection: 'posts', tenant: 'acme' })).toMatchObject({ revalidated: false })
    await expect(publish({ collection: 'posts', slug: 'first-light', tenant: 'acme' }, 'wrong')).rejects.toMatchObject({ statusCode: 401 })
    expect(keys).toEqual(before)
  })
})
