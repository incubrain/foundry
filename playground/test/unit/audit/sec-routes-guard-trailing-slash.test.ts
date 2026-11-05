import { describe, expect, it } from 'vitest'
import { guardTarget } from '@incubrain/foundry/modules/blog/server/utils/guard'

// Nitro's router serves `/api/_foundry/content/page/` and `/raw/blog/<slug>.md/`
// with the same handlers as the slash-less paths, but guardTarget() only
// recognises the exact pathnames, so the blog guard never runs for them.
// Verified against the built fixture: both URLs return 200 with the body of
// every scheduled / draft / bad-date post.
describe('sec-routes: blog guard trailing-slash bypass', () => {
  // audit: blog guard bypassed by a trailing slash on the content API — remove .fails when fixed
  it.fails('guards /api/_foundry/content/page/ (trailing slash) for the blog collection', () => {
    const target = guardTarget('/api/_foundry/content/page/', { collection: 'blog', path: '/blog/scheduled-post' }, '/blog')
    expect(target).toBe('/blog/scheduled-post')
  })

  // audit: blog guard bypassed by a trailing slash on the content API — remove .fails when fixed
  it.fails('denies /api/_foundry/content/surround/ (trailing slash) for the blog collection', () => {
    const target = guardTarget('/api/_foundry/content/surround/', { collection: 'blog', path: '/blog/live-post' }, '/blog')
    expect(target).toBe('deny')
  })

  // audit: blog guard bypassed by a trailing slash on /raw — remove .fails when fixed
  it.fails('guards /raw/blog/<slug>.md/ (trailing slash)', () => {
    const target = guardTarget('/raw/blog/scheduled-post.md/', {}, '/blog')
    expect(target).toBe('/blog/scheduled-post')
  })

  it('still guards the slash-less forms (control)', () => {
    expect(guardTarget('/api/_foundry/content/page', { collection: 'blog', path: '/blog/scheduled-post' }, '/blog')).toBe('/blog/scheduled-post')
    expect(guardTarget('/raw/blog/scheduled-post.md', {}, '/blog')).toBe('/blog/scheduled-post')
  })
})
