// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any

const BIN = fileURLToPath(new URL('../../../layer/bin/foundry-blog.mjs', import.meta.url))

let root: string
let client: Client

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'foundry-blog-mcp-'))
  client = new Client({ name: 'blog-test', version: '1.0.0' })
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [BIN, 'mcp', '--source', 'fixture', '--root', root],
    env: { ...process.env } as Record<string, string>,
  }))
})

afterEach(async () => {
  await client.close()
  rmSync(root, { recursive: true, force: true })
})

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const res = await client.callTool({ name, arguments: args })
  const [first] = res.content as { type: string, text: string }[]
  return { isError: res.isError === true, data: JSON.parse(first!.text) as Json }
}

describe('foundry-blog mcp', () => {
  it('lists the six tools', async () => {
    const { tools } = await client.listTools()
    expect(tools.map(t => t.name).sort()).toEqual(['get_post', 'list_posts', 'publish_post', 'schedule_post', 'unpublish_post', 'upsert_post'])
    const upsert = tools.find(t => t.name === 'upsert_post')!
    expect(upsert.inputSchema.required).toEqual(expect.arrayContaining(['title', 'body']))
    expect(upsert.description).toContain('DRAFT')
  })

  it('upsert saves a draft with a previewUrl; the other tools see it', async () => {
    const up = await call('upsert_post', { title: 'Via MCP', body: 'Hello from an agent.' })
    expect(up.isError).toBe(false)
    expect(up.data).toMatchObject({ ok: true, slug: 'via-mcp', state: 'draft', version: 'fx:1' })
    expect(up.data.previewUrl).toContain('/preview/posts/via-mcp')

    expect((await call('upsert_post', { title: 'Via MCP', body: 'Again.' })).data).toMatchObject({ version: 'fx:2' })
    expect((await call('list_posts')).data.posts).toMatchObject([{ slug: 'via-mcp', state: 'draft' }])
    expect((await call('get_post', { slug: 'via-mcp' })).data.body).toBe('Again.')

    expect((await call('schedule_post', { slug: 'via-mcp', at: '2099-03-04T05:06:07Z' })).data)
      .toMatchObject({ state: 'scheduled', scheduled: { type: 'publish', at: '2099-03-04T05:06:07.000Z' } })
    expect((await call('publish_post', { slug: 'via-mcp' })).data).toMatchObject({ state: 'published', live: true })
    expect((await call('unpublish_post', { slug: 'via-mcp' })).data).toMatchObject({ state: 'draft', live: false })
  })

  it('returns refusals as isError results', async () => {
    const missing = await call('get_post', { slug: 'ghost' })
    expect(missing.isError).toBe(true)
    expect(missing.data).toMatchObject({ ok: false, error: 'no-post' })
    const bad = await call('upsert_post', { title: 'T', body: 'x', publishAt: 'whenever' })
    expect(bad).toMatchObject({ isError: true, data: { ok: false, error: 'invalid' } })
    await call('upsert_post', { title: 'T', body: 'x' })
    await call('upsert_post', { title: 'T', body: 'y' })
    expect((await call('upsert_post', { title: 'T', body: 'z', baseVersion: 'fx:1' })).data).toMatchObject({ error: 'record-dirty' })
  })
})
