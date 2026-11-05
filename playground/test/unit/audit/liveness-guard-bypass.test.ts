// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { guardTarget } from '@incubrain/foundry/modules/blog/server/utils/guard'

// The blog guard pattern-matches the RAW request pathname, but Nitro's router
// dispatches on the decoded path, and Nuxt Content's raw route strips a
// trailing `/index`. Every case below reached a handler and returned 200 with
// the scheduled post's full title + body on the built fixture (see
// findings/liveness.md LIVE-1). The trailing-slash variants are covered by
// sec-routes-guard-trailing-slash.test.ts; these are the other shapes.
const Q_PAGE = { collection: 'blog', path: '/blog/scheduled-post' }
const Q_SURROUND = { collection: 'blog', path: '/blog/live-post' }

describe('liveness: blog guard bypass via encoding and path aliases', () => {
  // audit: LIVE-1 guard matches the raw pathname, router the decoded one — remove .fails when fixed
  it.fails('guards a percent-encoded ".md" suffix on the raw route', () => {
    expect(guardTarget('/raw/blog/scheduled-post%2Emd', {}, '/blog')).toBe('/blog/scheduled-post')
  })

  // audit: LIVE-1 guard matches the raw pathname, router the decoded one — remove .fails when fixed
  it.fails('guards a percent-encoded "/raw" segment', () => {
    expect(guardTarget('/%72aw/blog/scheduled-post.md', {}, '/blog')).toBe('/blog/scheduled-post')
  })

  // audit: LIVE-1 guard matches the raw pathname, router the decoded one — remove .fails when fixed
  it.fails('guards a percent-encoded blog prefix', () => {
    expect(guardTarget('/raw/%62log/scheduled-post.md', {}, '/blog')).toBe('/blog/scheduled-post')
  })

  // audit: LIVE-1 guard matches the raw pathname, router the decoded one — remove .fails when fixed
  it.fails('guards a percent-encoded content page endpoint', () => {
    expect(guardTarget('/api/_foundry/content/%70age', Q_PAGE, '/blog')).toBe('/blog/scheduled-post')
  })

  // audit: LIVE-1 guard matches the raw pathname, router the decoded one — remove .fails when fixed
  it.fails('denies a percent-encoded content surround endpoint', () => {
    expect(guardTarget('/api/_foundry/content/%73urround', Q_SURROUND, '/blog')).toBe('deny')
  })

  // audit: LIVE-1 raw route serves /raw/blog/<slug>/index.md as /blog/<slug> — remove .fails when fixed
  it.fails('names the path Nuxt Content will actually look up for /<slug>/index.md', () => {
    // Nuxt Content's raw handler strips a trailing `/index`; the guard checks
    // `/blog/scheduled-post/index`, finds no row, and lets the request through.
    expect(guardTarget('/raw/blog/scheduled-post/index.md', {}, '/blog')).toBe('/blog/scheduled-post')
  })

  it('control: the canonical shapes are guarded', () => {
    expect(guardTarget('/raw/blog/scheduled-post.md', {}, '/blog')).toBe('/blog/scheduled-post')
    expect(guardTarget('/raw/blog/scheduled%2Dpost.md', {}, '/blog')).toBe('/blog/scheduled-post')
    expect(guardTarget('/api/_foundry/content/page', Q_PAGE, '/blog')).toBe('/blog/scheduled-post')
    expect(guardTarget('/api/_foundry/content/surround', Q_SURROUND, '/blog')).toBe('deny')
  })
})
