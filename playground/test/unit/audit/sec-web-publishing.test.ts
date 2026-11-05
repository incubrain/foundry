// @vitest-environment node
// sec-web audit: the `foundry-blog` store (layer/modules/blog/core/store.mjs).
// Every case runs in a throwaway git repo under the OS temp dir; nothing pushes.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStore } from '@incubrain/foundry/modules/blog/core/store.mjs'
import { parsePost, postState } from '@incubrain/foundry/modules/blog/core/post.mjs'

const NOW = new Date('2026-06-01T00:00:00Z')
let repo: string
const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim()

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'secw-blog-'))
  execFileSync('git', ['init', '-q', '-b', 'main', repo])
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.com')
  git('commit', '-q', '--allow-empty', '-m', 'init')
})
afterEach(() => rmSync(repo, { recursive: true, force: true }))

/** A post a human committed with a non-boolean draft flag. */
function humanDraft(slug: string, draftLine: string) {
  mkdirSync(join(repo, 'content/blog'), { recursive: true })
  writeFileSync(
    join(repo, 'content/blog', `${slug}.md`),
    `---\ntitle: Embargoed\npublishAt: "2026-01-01T00:00:00Z"\n${draftLine}\n---\n\nnot for release\n`,
  )
  git('add', '.')
  git('commit', '-q', '-m', 'human draft')
}

const fileState = (slug: string) =>
  postState(parsePost(readFileSync(join(repo, 'content/blog', `${slug}.md`), 'utf8')).frontmatter, NOW)

describe('sec-web: foundry-blog store — publishing guards', () => {
  // `postState` (and @nuxt/content's BOOLEAN insert, `!!value`) treat any
  // non-false draft value as a draft, so these posts are hidden on the site.
  // `renderPost` → `orderFrontmatter` rewrites draft as `fm.draft === true`,
  // so ANY rewrite of such a post (an upsert that only fixes the title)
  // writes `draft: false` and the hidden post goes live on the next deploy.
  // The commit message still says "(draft, …)", computed from the pre-render value.
  for (const draftLine of ['draft: "true"', 'draft: yes', 'draft: 1']) {
    // audit: SECW-5 store rewrite flips a non-boolean draft to live — remove .fails when fixed
    it.fails(`an upsert that does not touch draft keeps a "${draftLine}" post hidden`, () => {
      humanDraft('embargoed', draftLine)
      const store = createStore({ root: repo, now: () => NOW })
      expect(store.get('embargoed').post.state).toBe('draft')

      store.upsert({ slug: 'embargoed', title: 'Embargoed (typo fixed)', body: 'not for release' })

      expect(fileState('embargoed')).toBe('draft')
    })
  }

  it('rejects path-traversal and absolute slugs, and --dir outside the repo', () => {
    const store = createStore({ root: repo, now: () => NOW })
    for (const slug of ['../../nuxt.config', '/etc/passwd', 'a/b', '..', 'A']) {
      expect(() => store.upsert({ slug, title: 't', body: 'b' })).toThrow(/slug/)
    }
    expect(() => createStore({ root: repo, dir: '../outside' })).toThrow(/inside the repo root/)
    expect(() => createStore({ root: repo, dir: '/tmp/outside' })).toThrow(/inside the repo root/)
    expect(existsSync(join(repo, '..', 'nuxt.config.md'))).toBe(false)
  })

  it('a title or body carrying frontmatter delimiters cannot set draft/publishAt', () => {
    const store = createStore({ root: repo, now: () => NOW })
    const title = 'Evil\n---\ndraft: false\npublishAt: "2000-01-01T00:00:00Z"\n---\n'
    store.upsert({ slug: 'inj', title, body: '---\ndraft: false\n---\nhi', draft: true, publishAt: '2099-01-01T00:00:00Z' })
    const { frontmatter } = parsePost(readFileSync(join(repo, 'content/blog/inj.md'), 'utf8'))
    expect(frontmatter.title).toBe(title.trim())
    expect(frontmatter.draft).toBe(true)
    expect(frontmatter.publishAt).toBe('2099-01-01T00:00:00.000Z')
  })
})
