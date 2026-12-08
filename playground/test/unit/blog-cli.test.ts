// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any

const BIN = fileURLToPath(new URL('../../../layer/bin/foundry-blog.mjs', import.meta.url))
const POST = { title: 'Hello World', description: 'First post', body: 'Hi **there**.', author: 'Ann', tags: ['a'] }

let root: string
const fixtureFile = () => join(root, 'content.fixture.json')

function cli(args: string[], input?: unknown, env: Record<string, string> = {}) {
  const run = spawnSync(process.execPath, [BIN, ...args], {
    cwd: root,
    input: input === undefined ? '' : JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, FOUNDRY_CONTENT_SOURCE: 'fixture', ...env },
  })
  return { code: run.status, out: JSON.parse(run.stdout) as Json, stderr: run.stderr }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'foundry-blog-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('foundry-blog upsert', () => {
  it('saves a draft with a preview link and converts Markdown to HTML', () => {
    const { code, out } = cli(['upsert'], POST)
    expect(code).toBe(0)
    expect(out).toMatchObject({
      ok: true,
      slug: 'hello-world',
      state: 'draft',
      live: false,
      version: 'fx:1',
      scheduled: null,
      previewUrl: '/preview/posts/hello-world?token=fixture-preview',
    })
    const stored = JSON.parse(readFileSync(fixtureFile(), 'utf8')).posts
    expect(stored).toHaveLength(1)
    expect(stored[0].html).toBe('<p>Hi <strong>there</strong>.</p>')
  })

  it('updates one draft when the slug repeats', () => {
    cli(['upsert'], POST)
    const second = cli(['upsert'], { ...POST, body: 'Changed.' })
    expect(second.out).toMatchObject({ ok: true, version: 'fx:2', state: 'draft' })
    expect(JSON.parse(readFileSync(fixtureFile(), 'utf8')).posts).toHaveLength(1)
    expect(cli(['get', 'hello-world']).out).toMatchObject({ body: 'Changed.', title: 'Hello World', tags: ['a'] })
  })

  it('refuses a stale baseVersion as record-dirty', () => {
    cli(['upsert'], POST)
    cli(['upsert'], POST)
    const stale = cli(['upsert'], { ...POST, baseVersion: 'fx:1' })
    expect(stale.code).toBe(2)
    expect(stale.out).toMatchObject({ ok: false, error: 'record-dirty', version: 'fx:2' })
    expect(cli(['upsert'], { ...POST, baseVersion: 'fx:2' }).out).toMatchObject({ ok: true, version: 'fx:3' })
  })

  it('refuses invalid input with exit 2 and the issues', () => {
    for (const input of [{ body: 'x' }, { title: 'T', body: 'x', publishAt: 'soon' }, { title: 'T', body: 'x', surprise: 1 }]) {
      const { code, out } = cli(['upsert'], input)
      expect(code).toBe(2)
      expect(out).toMatchObject({ ok: false, error: 'invalid' })
    }
    const notJson = spawnSync(process.execPath, [BIN, 'upsert'], { cwd: root, input: '{', encoding: 'utf8', env: { ...process.env, FOUNDRY_CONTENT_SOURCE: 'fixture' } })
    expect(notJson.status).toBe(2)
  })
})

describe('foundry-blog publish / schedule / unpublish', () => {
  it('publishes now: live', () => {
    cli(['upsert'], POST)
    expect(cli(['publish', 'hello-world']).out).toMatchObject({ ok: true, state: 'published', live: true, scheduled: null })
  })

  it('schedules a future time, and moves it when called again', () => {
    cli(['upsert'], POST)
    const first = cli(['schedule', 'hello-world', '--at', '2099-03-04T05:06:07Z'])
    expect(first.out).toMatchObject({ state: 'scheduled', live: false, scheduled: { type: 'publish', at: '2099-03-04T05:06:07.000Z' } })
    expect(cli(['schedule', 'hello-world', '--at', '2099-05-01']).out.scheduled.at).toBe('2099-05-01T00:00:00.000Z')
  })

  it('schedule needs --at, and a past time publishes now', () => {
    cli(['upsert'], POST)
    expect(cli(['schedule', 'hello-world']).out).toMatchObject({ ok: false, error: 'invalid' })
    expect(cli(['publish', 'hello-world', '--at', '2020-01-01']).out).toMatchObject({ state: 'published', live: true })
  })

  it('unpublish takes a post back to draft, or schedules the takedown', () => {
    cli(['upsert'], POST)
    cli(['publish', 'hello-world'])
    expect(cli(['unpublish', 'hello-world', '--at', '2099-01-01']).out).toMatchObject({ state: 'published', scheduled: { type: 'unpublish' } })
    expect(cli(['unpublish', 'hello-world']).out).toMatchObject({ state: 'draft', live: false })
  })

  it('refuses a stale --base-version and an unknown slug', () => {
    cli(['upsert'], POST)
    expect(cli(['publish', 'hello-world', '--base-version', 'fx:9']).out).toMatchObject({ error: 'record-dirty' })
    expect(cli(['publish', 'ghost']).out).toMatchObject({ ok: false, error: 'no-post' })
    expect(cli(['unpublish', 'ghost']).code).toBe(2)
  })
})

describe('foundry-blog list / get', () => {
  it('lists newest first without previewUrl', () => {
    cli(['upsert'], { ...POST, title: 'Old', slug: 'old', publishAt: '2020-01-01T00:00:00Z' })
    cli(['upsert'], { ...POST, title: 'New', slug: 'new', publishAt: '2021-01-01T00:00:00Z' })
    cli(['publish', 'old', '--at', '2020-01-01'])
    cli(['publish', 'new', '--at', '2021-01-01'])
    const { out } = cli(['list'])
    expect(out.ok).toBe(true)
    expect(out.posts.map((p: Json) => p.slug)).toEqual(['new', 'old'])
    expect(out.posts[0].previewUrl).toBeUndefined()
  })

  it('get returns the preview link; an unknown command is refused', () => {
    cli(['upsert'], POST)
    expect(cli(['get', 'hello-world']).out.previewUrl).toContain('fixture-preview')
    expect(cli(['nope'])).toMatchObject({ code: 2, out: { error: 'invalid' } })
  })

  it('honours FOUNDRY_CONTENT_FIXTURE', () => {
    cli(['upsert'], POST, { FOUNDRY_CONTENT_FIXTURE: 'data/site.json' })
    expect(JSON.parse(readFileSync(join(root, 'data/site.json'), 'utf8')).posts).toHaveLength(1)
  })
})

describe('foundry-blog --source', () => {
  it('refuses a source with no writer.mjs', () => {
    const { code, out } = cli(['list', '--source', 'nowhere'])
    expect(code).toBe(2)
    expect(out).toMatchObject({ ok: false, error: 'invalid' })
    expect(out.message).toContain('has no writer.mjs')
  })

  it('loads a custom folder\'s writer.mjs, relative to --root', () => {
    mkdirSync(join(root, 'my-source'))
    writeFileSync(join(root, 'my-source/writer.mjs'), `
      export function createWriter(env) {
        return { list: async () => [{ slug: 'custom', root: env.FOUNDRY_ROOT }] }
      }
    `)
    const { code, out } = cli(['list', '--source', 'my-source', '--root', root])
    expect(code).toBe(0)
    expect(out.posts[0]).toMatchObject({ slug: 'custom', root })
  })

  it('exits 1 on an unexpected error', () => {
    mkdirSync(join(root, 'bad'))
    writeFileSync(join(root, 'bad/writer.mjs'), 'export function createWriter() { return { list: async () => { throw new Error(\'boom\') } } }')
    expect(cli(['list', '--source', 'bad'])).toMatchObject({ code: 1, out: { ok: false, error: 'error', message: 'boom' } })
  })
})
