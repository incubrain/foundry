// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import configModule from '@incubrain/foundry/modules/config'

// The config module registers a type template; that needs a live Nuxt context,
// which these unit tests deliberately do not build. Only nuxt.options is exercised.
vi.mock('@nuxt/kit', async (importOriginal) => {
  const kit = await importOriginal<typeof import('@nuxt/kit')>()
  return { ...kit, addTypeTemplate: vi.fn() }
})

// Every env var inferSiteURL() reads. Cleared so the host running the tests cannot leak in.
const HOST_ENV = ['NUXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_VERCEL_URL', 'URL', 'CI_PAGES_URL', 'CF_PAGES_URL']

async function runConfigModule(options: Record<string, unknown>) {
  const nuxt = {
    _version: '4.5.2',
    options: { rootDir: '/nonexistent-audit-root', appConfig: {}, ...options },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as unknown as { options: Record<string, any> }
  await configModule(undefined, nuxt as never)
  return nuxt.options
}

describe('sidefx-a: llms.txt domain follows the consumer site.url', () => {
  beforeEach(() => {
    for (const key of HOST_ENV) vi.stubEnv(key, '')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  // Control: with no host env var, the consumer's explicit site.url is used.
  it('uses the consumer site.url when no deploy-host env var is set', async () => {
    const opts = await runConfigModule({ site: { url: 'https://www.example.com' }, llms: {} })

    expect(opts.llms.domain).toBe('https://www.example.com')
    expect(opts.site.url).toBe('https://www.example.com')
  })

  // audit: llms.txt domain is taken from a deploy-host env var over the consumer's explicit site.url — remove .fails when fixed
  it.fails('keeps llms.domain equal to the consumer site.url when a host env var is present', async () => {
    vi.stubEnv('CF_PAGES_URL', 'https://abc123.my-site.pages.dev')

    const opts = await runConfigModule({ site: { url: 'https://www.example.com' }, llms: {} })

    // site.url stays canonical (consumer value wins in defu), but llms.domain is the deploy host.
    expect(opts.site.url).toBe('https://www.example.com')
    expect(opts.llms.domain).toBe('https://www.example.com')
  })
})
