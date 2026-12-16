// @vitest-environment node
// The CLI/MCP helpers over a source's writer: a writer with no list (payload: the CMS
// writer API has none) refuses plainly; get falls back to status.
import { describe, expect, it } from 'vitest'
import { getPost, listPosts } from '@incubrain/foundry/modules/content-source/writer.mjs'

const statusOnly = { name: 'payload', status: async (slug: string) => ({ ok: true, slug, state: 'draft' }) }

describe('writer helpers', () => {
  it('list refuses with invalid when the writer cannot list', () => {
    expect(() => listPosts(statusOnly)).toThrow(expect.objectContaining({ code: 'invalid', message: expect.stringContaining('payload source cannot list') }))
  })
  it('list unwraps the CMS envelope', async () => {
    await expect(listPosts({ ...statusOnly, list: async () => ({ ok: true, tenant: 't', posts: [{ slug: 'a' }] }) })).resolves.toEqual([{ slug: 'a' }])
  })
  it('get falls back to status', async () => {
    await expect(getPost(statusOnly, 'a-post')).resolves.toMatchObject({ slug: 'a-post', state: 'draft' })
  })
  it('get uses the writer\'s own get when it has one', async () => {
    await expect(getPost({ ...statusOnly, get: async () => ({ body: 'md' }) }, 'a-post')).resolves.toEqual({ body: 'md' })
  })
})
