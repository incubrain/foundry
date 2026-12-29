import { afterEach, describe, expect, it, vi } from 'vitest'
import { findChange, pageOf, pagesOf, samePage } from '@incubrain/foundry/modules/review/runtime/overlay/places'
import { changeStop, commentStop } from '@incubrain/foundry/modules/review/runtime/overlay/stops'
import { reviewSince } from '@incubrain/foundry/modules/review/runtime/token'
import type { Change } from '@incubrain/foundry/modules/review/runtime/overlay/types'

const change = (files: string[], lines?: Change['lines']): Change => ({ id: 'a', title: 't', detail: '', files, lines, at: '' })

describe('a file → the page that shows it', () => {
  it('reads Nuxt pages, layers and content; one file for many pages has no route', () => {
    expect(['app/pages/index.vue', 'app/pages/book/confirm.vue', 'layers/shop/app/pages/cart/index.vue', 'content/index.md', 'content/pages/about.md', 'content/2.guide/1.start.md'].map(pageOf))
      .toEqual(['/', '/book/confirm', '/cart', '/', '/about', '/guide/start'])
    expect(['app/pages/updates/[slug].vue', 'app/components/Hero.vue', 'content/settings.yml', 'app/assets/book.css'].map(pageOf)).toEqual([null, null, null, null])
  })

  it('looks on its own pages, the open one first; a component on this page then the home page; a style nowhere', () => {
    expect(pagesOf(changeStop(change(['app/pages/index.vue', 'app/pages/book.vue'])), '/book/')).toEqual(['/book', '/'])
    expect(pagesOf(changeStop(change(['app/components/Hero.vue'])), '/book')).toEqual(['/book', '/'])
    expect(pagesOf(changeStop(change(['app/assets/book.css'])), '/book')).toEqual([])
    const root = { id: 'c', parent: null, ref: 'site:x/gallery', text: '', status: 'open' as const, at: '' }
    expect(pagesOf(commentStop({ root: { ...root, anchor: {} }, replies: [] }), '/')).toEqual(['/gallery'])
    expect(pagesOf(commentStop({ root: { ...root, anchor: null }, replies: [] }), '/')).toEqual([])
    expect(samePage('/book/', '/book') && samePage('/', '')).toBe(true)
  })
})

describe('a change → its element, over the traced sources', () => {
  /** Draws `html` with each `data-at="file:line"` traced as Vue's tracer would. */
  function draw(html: string) {
    document.body.innerHTML = html
    const vnodeToPos = new WeakMap<object, unknown>()
    for (const el of document.body.querySelectorAll('[data-at]')) {
      const [file, line] = el.getAttribute('data-at')!.split(':')
      const props = {}
      vnodeToPos.set(props, [`/site/${file}`, Number(line), 1])
      Object.assign(el, { __vnode: { props } })
    }
    vi.stubGlobal('__vue_tracer__', { vnodeToPos })
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 10, height: 10, top: 0, bottom: 10, left: 0, right: 10 } as DOMRect)
  }
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })
  const P = 'app/pages/index.vue'
  const at = (el: Element | null) => el?.getAttribute('data-at') ?? null

  it('takes the element written on the changed lines, or the nearest one above them', () => {
    draw(`<main data-at="${P}:10"><h1 data-at="${P}:12">a</h1><section data-at="${P}:20"><p data-at="${P}:21">b</p></section></main>`)
    expect(at(findChange(change([P], { [P]: [[20, 24]] }), '/site'))).toBe(`${P}:20`)
    expect(at(findChange(change([P], { [P]: [[13, 14]] }), '/site'))).toBe(`${P}:12`)
  })

  it('a component without lines is its own root; a whole page is no place, and nor is a file this page does not draw', () => {
    draw(`<main data-at="${P}:10"><div data-at="app/components/Hero.vue:3"><b data-at="app/components/Hero.vue:4">x</b></div></main>`)
    expect(at(findChange(change(['app/components/Hero.vue']), '/site'))).toBe('app/components/Hero.vue:3')
    expect(findChange(change([P]), '/site')).toBeNull()
    expect(findChange(change(['app/components/Other.vue']), '/site')).toBeNull()
  })
})

describe('where the changes start', () => {
  afterEach(() => sessionStorage.clear())
  it('is kept beside the token; a start that names none forgets the last one', () => {
    expect(reviewSince(new URL('http://localhost:3000/?polaris_review=rv_a&polaris_since=abc1234'))).toBe('abc1234')
    expect(reviewSince(new URL('http://localhost:3000/book'))).toBe('abc1234')
    expect(reviewSince(new URL('http://localhost:3000/?polaris_review=rv_b'))).toBeNull()
    expect(reviewSince(new URL('http://localhost:3000/book'))).toBeNull()
  })
})
