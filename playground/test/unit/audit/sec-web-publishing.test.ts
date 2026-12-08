// @vitest-environment node
// sec-web audit: what foundry-blog lets through to a source's writer. The git store
// (path traversal, frontmatter injection) is gone; the slug now reaches a CMS query
// or a fixture file key, so it must keep the one shape a post slug has.
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { validatePostInput } from '@incubrain/foundry/modules/blog/core/post.mjs'

const BIN = resolve(__dirname, '../../../../layer/bin/foundry-blog.mjs')
const BAD = ['../escape', '/etc/passwd', 'a/b', 'Upper', 'a--b', 'x?where[tenant]=other', '']

function cli(args: string[]) {
  const root = mkdtempSync(join(tmpdir(), 'secw-blog-'))
  writeFileSync(join(root, 'content.fixture.json'), '{"posts":[]}')
  try {
    return { code: 0, out: JSON.parse(execFileSync('node', [BIN, '--source', 'fixture', '--root', root, ...args], { encoding: 'utf8' })) }
  }
  catch (error) {
    const e = error as { status: number, stdout: string }
    return { code: e.status, out: JSON.parse(e.stdout) }
  }
}

describe('sec-web: foundry-blog slug guards', () => {
  it.each(BAD)('upsert refuses slug %j before any writer sees it', (slug) => {
    const checked = validatePostInput({ slug, title: 'T', body: 'b' })
    expect(checked.ok).toBe(false)
  })

  it.each(BAD.filter(Boolean))('get/publish/unpublish refuse slug %j', (slug) => {
    for (const command of ['get', 'publish', 'unpublish']) {
      const { code, out } = cli([command, slug])
      expect(code).toBe(2)
      expect(out).toMatchObject({ ok: false, error: 'invalid' })
    }
  })
})
