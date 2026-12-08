// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

// A content source that throws must not take llms.txt, llms-full.txt or the sitemap down.
const down = () => Promise.reject(new Error('CMS down'))
vi.mock('../../../layer/modules/content-source/server/utils/pages', () => ({
  sourcePagesOn: () => true,
  listSourcePages: () => Promise.resolve([{ path: '/about', title: 'About' }]),
  findSourcePage: down,
  sourcePageMarkdown: () => Promise.resolve('# x'),
}))
vi.mock('../../../layer/modules/blog/server/utils/posts', () => ({
  queryLivePosts: down,
  findLivePost: down,
}))
vi.mock('@nuxt/content/server', () => ({
  queryCollection: () => ({ select: () => ({ all: () => Promise.resolve([]) }) }),
}))

type Hook = (...args: unknown[]) => unknown

function hooksOf(plugin: (app: unknown) => void) {
  const registered: Record<string, Hook> = {}
  let onRequest: Hook = () => {}
  const hookOnce = (_: string, fn: Hook) => {
    onRequest = fn
  }
  const hook = (name: string, fn: Hook) => {
    registered[name] = fn
  }
  plugin({ hooks: { hookOnce, hook } })
  onRequest()
  return registered
}

describe('discovery with the source down', () => {
  vi.stubGlobal('defineNitroPlugin', (fn: (app: unknown) => void) => fn)

  it('llms-full.txt keeps its contents when a source page read throws', async () => {
    const h = hooksOf((await import('../../../layer/modules/content-source/server/plugins/discovery')).default as never)
    const contents = ['# Existing']
    await expect(h['llms:generate:full']!({}, {}, contents)).resolves.toBeUndefined()
    expect(contents).toEqual(['# Existing'])
  })

  it('the blog section is skipped, with one warning, when the source throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const h = hooksOf((await import('../../../layer/modules/blog/server/plugins/discovery')).default as never)
    const contents = ['# Existing']
    const options = { sections: [{ title: 'Pages', contentCollection: 'pages' }] }
    const urls = [{ loc: '/' }]
    await h['llms:generate']!({}, options)
    await h['llms:generate:full']!({}, {}, contents)
    await h['sitemap:input']!({ urls, event: {} })
    expect(options.sections).toEqual([{ title: 'Pages', contentCollection: 'pages' }])
    expect(contents).toEqual(['# Existing'])
    expect(urls).toEqual([{ loc: '/' }])
    expect(warn).toHaveBeenCalledTimes(3)
    warn.mockRestore()
  })
})
