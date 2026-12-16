// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mergePages } from '../../../layer/modules/content-source/runtime/merge-pages'

describe('mergePages', () => {
  const md = [
    { path: '/a', title: 'A md' },
    { path: '/b/', title: 'B md' },
    { path: '/c', title: 'C md' },
  ]
  const src = [
    { path: '/b', title: 'B src', updatedAt: '2026-01-01' },
    { path: '/d', title: 'D src' },
  ]

  it('source wins at a shared path (trailing slash ignored); Markdown-only stays', () => {
    const merged = mergePages(md, src)
    expect(merged.map(p => [p.path, p.title, p.source])).toEqual([
      ['/a', 'A md', false],
      ['/c', 'C md', false],
      ['/b', 'B src', true],
      ['/d', 'D src', true],
    ])
  })

  it('no source pages: every Markdown page, unchanged', () => {
    expect(mergePages(md, []).map(p => p.path)).toEqual(['/a', '/b/', '/c'])
  })
})

// The MCP tools read through the shared helpers; stub them and the Nitro auto-imports.
const helpers = vi.hoisted(() => ({
  listAllPages: vi.fn(),
  findSourcePage: vi.fn(),
  sourcePagesOn: vi.fn(),
  queryFirst: vi.fn(),
}))
vi.mock('../../../layer/modules/content-source/server/utils/pages', () => ({
  listAllPages: helpers.listAllPages,
  findSourcePage: helpers.findSourcePage,
  sourcePagesOn: helpers.sourcePagesOn,
}))
vi.mock('@nuxt/content/server', () => ({
  queryCollection: () => ({ where: () => ({ select: () => ({ first: helpers.queryFirst }) }) }),
}))
vi.mock('../../../layer/shared/utils/meta', () => ({ inferSiteURL: () => 'http://site.test' }))

const text = (res: unknown) => JSON.parse((res as { content: { text: string }[] }).content[0]!.text)

async function tool(name: string) {
  vi.stubGlobal('defineMcpTool', (def: unknown) => def)
  vi.stubGlobal('useEvent', () => ({ path: '/mcp' }))
  vi.stubGlobal('getRequestURL', () => ({ origin: 'http://site.test' }))
  vi.stubGlobal('jsonResult', (data: unknown) => ({ content: [{ type: 'text', text: JSON.stringify(data) }] }))
  vi.stubGlobal('errorResult', (message: string) => ({ isError: true, content: [{ type: 'text', text: JSON.stringify({ error: message }) }] }))
  vi.stubGlobal('$fetch', async (url: string) => `raw of ${url}`)
  vi.resetModules()
  return (await import(`../../../layer/server/mcp/tools/${name}.ts`)).default as { handler: (args: Record<string, unknown>) => Promise<unknown> }
}

describe('MCP page tools read the content source', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    helpers.sourcePagesOn.mockReturnValue(true)
  })

  it('list-pages lists a source-only page next to a Markdown one', async () => {
    helpers.listAllPages.mockResolvedValue([
      { path: '/md', title: 'Md', source: false },
      { path: '/only-src', title: 'Src', description: 'd', source: true },
    ])
    const out = text(await (await tool('list-pages')).handler({}))
    expect(out.map((p: { path: string }) => p.path)).toEqual(['/md', '/only-src'])
    expect(out[1]).toMatchObject({ title: 'Src', contentHash: expect.any(String) })
  })

  it('get-page returns a source-only page without touching the Markdown collection', async () => {
    helpers.findSourcePage.mockResolvedValue({ path: '/only-src', title: 'Src', description: 'd' })
    const out = text(await (await tool('get-page')).handler({ path: '/only-src' }))
    expect(out).toMatchObject({ title: 'Src', path: '/only-src', content: 'raw of /raw/only-src.md' })
    expect(helpers.queryFirst).not.toHaveBeenCalled()
  })

  it('get-page falls back to Markdown, and is not found when neither has the page', async () => {
    helpers.findSourcePage.mockResolvedValue(null)
    helpers.queryFirst.mockResolvedValueOnce({ path: '/md', title: 'Md' })
    expect(text(await (await tool('get-page')).handler({ path: '/md' }))).toMatchObject({ title: 'Md' })
    helpers.queryFirst.mockResolvedValueOnce(null)
    expect(text(await (await tool('get-page')).handler({ path: '/nope' })).error).toContain('Page not found')
  })

  it('get-page with pages off never asks the source', async () => {
    helpers.sourcePagesOn.mockReturnValue(false)
    helpers.queryFirst.mockResolvedValue({ path: '/md', title: 'Md' })
    await (await tool('get-page')).handler({ path: '/md' })
    expect(helpers.findSourcePage).not.toHaveBeenCalled()
  })

  it('what-changed includes a source-only page with its updatedAt, and honours since', async () => {
    helpers.listAllPages.mockResolvedValue([
      { path: '/old', title: 'Old', updatedAt: '2020-01-01' },
      { path: '/only-src', title: 'Src', updatedAt: '2026-05-01', source: true },
    ])
    const out = text(await (await tool('what-changed')).handler({ since: '2025-01-01' }))
    expect(out.items.map((i: { path: string }) => i.path)).toEqual(['/only-src'])
    expect(out.items[0]).toMatchObject({ modifiedAt: '2026-05-01' })
  })
})
