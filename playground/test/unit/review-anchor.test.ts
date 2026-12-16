import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildAnchor, cssPath, findAnchor } from '@incubrain/foundry/modules/review/runtime/overlay/anchor'
import { chainOf, holdsOf, relativeFile, resolveSource } from '@incubrain/foundry/modules/review/runtime/overlay/source'
import { gapsOf, openTag, spacedText, stylesOf } from '@incubrain/foundry/modules/review/runtime/overlay/look'
import { pinState } from '@incubrain/foundry/modules/review/runtime/overlay/useAnchors'
import { pinAt } from '@incubrain/foundry/modules/review/runtime/overlay/pinAt'
import type { Thread } from '@incubrain/foundry/modules/review/runtime/overlay/types'

type Traced = Element & { __vnode?: { props: object } }
const ROOT = '/work/site'

/** Stand-in for vite-plugin-vue-tracer: record `file:line` for an element the way the plugin does. */
function trace(el: Element, file: string, line: number) {
  const props = {}
  ;(el as Traced).__vnode = { props }
  ;(globalThis as { __vue_tracer__?: { vnodeToPos: WeakMap<object, unknown> } }).__vue_tracer__!.vnodeToPos.set(props, [file, line, 1])
}

function page(html: string) {
  document.body.innerHTML = html
}

beforeEach(() => {
  ;(globalThis as { __vue_tracer__?: unknown }).__vue_tracer__ = { vnodeToPos: new WeakMap() }
  page('')
})

describe('relativeFile / resolveSource', () => {
  it('strips the Nuxt root and keeps layer files as package paths', () => {
    expect(relativeFile(`${ROOT}/app/pages/index.vue`, ROOT)).toBe('app/pages/index.vue')
    expect(relativeFile('/x/node_modules/.pnpm/a/node_modules/@incubrain/foundry/app/A.vue')).toBe('@incubrain/foundry/app/A.vue')
  })

  it('reports the nearest traced ancestor and how far up it was', () => {
    page('<section><h1><span>Hello</span></h1></section>')
    trace(document.querySelector('h1')!, `${ROOT}/app/pages/index.vue`, 12)
    expect(resolveSource(document.querySelector('span')!, ROOT)).toEqual({ source: 'app/pages/index.vue:12', hops: 1 })
  })

  it('answers null when nothing was traced (a production build)', () => {
    page('<p>plain</p>')
    expect(resolveSource(document.querySelector('p')!, ROOT)).toBeNull()
  })
})

describe('an element written in a content page', () => {
  type Inst = { vnode: object, parent: Inst | null, type?: object, props?: object }
  const inst = (parent: Inst | null, type: object, props = {}): Inst => ({ vnode: {}, parent, type, props })
  const slug = inst(null, { __file: `${ROOT}/node_modules/@incubrain/foundry/app/pages/[...slug].vue` })
  const renderer = inst(slug, { __name: 'ContentRenderer', __file: '/x/node_modules/@nuxt/content/R.vue' }, { value: { id: 'pages/index.md', stem: 'index' } })
  const section = inst(renderer, { __name: 'UPageSection', __file: '/x/node_modules/@nuxt/ui/PageSection.vue' })
  const banner = inst(section, { __file: `${ROOT}/app/components/ExploreMapBanner.vue` })
  const owned = (el: Element, by: Inst) => ((el as unknown as { __vueParentComponent: Inst }).__vueParentComponent = by)

  beforeEach(() => {
    page('<main><section><div><h2>Map</h2></div></section></main>')
    trace(document.querySelector('main')!, '/x/node_modules/@incubrain/foundry/app/pages/[...slug].vue', 45)
    owned(document.querySelector('main')!, slug)
    owned(document.querySelector('section')!, section)
    owned(document.querySelector('div')!, section)
    owned(document.querySelector('h2')!, banner)
  })

  it('answers with the content file, not the catch-all page that renders it', () => {
    expect(resolveSource(document.querySelector('div')!, ROOT)).toEqual({ source: 'content/pages/index.md', hops: 0 })
    expect(resolveSource(document.querySelector('main')!, ROOT)?.source).toBe('@incubrain/foundry/app/pages/[...slug].vue:45')
  })

  it('names the file alone when the tracer is not running', () => {
    delete (globalThis as { __vue_tracer__?: unknown }).__vue_tracer__
    expect(resolveSource(document.querySelector('h2')!, ROOT)?.source).toBe('app/components/ExploreMapBanner.vue')
    expect(resolveSource(document.querySelector('div')!, ROOT)?.source).toBe('content/pages/index.md')
  })

  it('drops the folder a content id says twice', () => {
    owned(document.querySelector('div')!, inst(slug, {}, { value: { id: 'blog/blog/dark-skies.md', stem: 'blog/dark-skies' } }))
    expect(resolveSource(document.querySelector('div')!, ROOT)?.source).toBe('content/blog/dark-skies.md')
  })

  it('keeps the line of a component of ours drawn inside that content', () => {
    trace(document.querySelector('h2')!, `${ROOT}/app/components/ExploreMapBanner.vue`, 12)
    expect(resolveSource(document.querySelector('h2')!, ROOT)?.source).toBe('app/components/ExploreMapBanner.vue:12')
  })

  it('names what renders it, up to the page, and our components inside it', () => {
    expect(chainOf(document.querySelector('h2')!, ROOT)).toBe('app/components/ExploreMapBanner.vue < UPageSection < content/pages/index.md < @incubrain/foundry/app/pages/[...slug].vue')
    expect(holdsOf(document.querySelector('section')!, ROOT)).toBe('app/components/ExploreMapBanner.vue')
    expect(holdsOf(document.querySelector('h2')!, ROOT)).toBe('')
  })
})

describe('what the element looks like', () => {
  it('writes the opening tag without Vue scope ids', () => {
    page('<a href="/book" class="v-btn hero-cta" data-v-02281a80="">See dates</a>')
    expect(openTag(document.querySelector('a')!)).toBe('<a href="/book" class="v-btn hero-cta">')
  })

  it('reads blocks apart and leaves inline words joined', () => {
    page('<div id="t"><p>Not a Privi<b style="display:inline">lege</b></p><p>Light the night</p></div>')
    expect(spacedText(document.getElementById('t')!, 200)).toBe('Not a Privilege Light the night')
    expect(spacedText(document.getElementById('t')!, 10)).toHaveLength(10)
  })

  it('sends only styles that differ from the plain default', () => {
    page('<div id="t" style="display:flex;padding:9px 28px;position:static;opacity:1">x</div>')
    const styles = stylesOf(document.getElementById('t')!)
    expect(styles).toContain('display: flex')
    expect(styles).toContain('padding: 9px 28px')
    expect(styles).not.toMatch(/position|opacity/)
  })

  it('measures to the nearest sibling, else to the parent edge', () => {
    page('<section><p></p><a id="t"></a></section>')
    const at = (sel: string, left: number, top: number, width: number, height: number) => {
      document.querySelector(sel)!.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect
    }
    at('section', 0, 0, 800, 200)
    at('p', 60, 20, 600, 40)
    at('a', 60, 82, 230, 52)
    expect(gapsOf(document.getElementById('t')!)).toBe('top 22 · right 510 (edge) · bottom 66 (edge) · left 60 (edge)')
  })
})

describe('pinState', () => {
  const thread = (over: Partial<Thread['root']>): Thread => ({
    root: { id: 'a', parent: null, ref: 'site:x/', text: 't', status: 'open', anchor: null, at: '', ...over },
    replies: [],
  })

  it('walks queued → fixed → verified, and a reopened fix is queued again', () => {
    expect(pinState(thread({}), true)).toBe('queued')
    expect(pinState(thread({ status: 'resolved', done_in: 'fix:abc' }), true)).toBe('fixed')
    expect(pinState(thread({ status: 'resolved', done_in: 'verified:abc' }), true)).toBe('verified')
    expect(pinState(thread({ status: 'answered', done_in: 'fix:abc' }), true)).toBe('queued')
  })

  it('shows an element that cannot be found as moved, unless it was already verified', () => {
    expect(pinState(thread({}), false)).toBe('moved')
    expect(pinState(thread({ done_in: 'verified:abc' }), false)).toBe('verified')
  })
})

describe('buildAnchor / findAnchor', () => {
  it('packs only the anchor keys Polaris keeps, within its length limits', () => {
    page('<main data-section="hero"><h1 data-testid="headline">Domain-specific AI</h1></main>')
    const h1 = document.querySelector('h1')!
    trace(h1, `${ROOT}/app/pages/index.vue`, 7)
    const anchor = buildAnchor(h1, { x: 5, y: 5 }, ROOT)
    expect(anchor).toMatchObject({ source: 'app/pages/index.vue:7', testid: 'headline', section: 'hero', label: 'Domain-specific AI', offset: 0 })
    expect(anchor.mark).toBe('el:[data-section="hero"]>h1')
    expect(cssPath(h1).length).toBeLessThanOrEqual(200)
  })

  it('re-finds an element after its copy was rewritten, the page reordered and wrapped', () => {
    page('<main><section><h2>Specialists outperform generalists</h2></section><section><h2>Another heading here</h2></section></main>')
    const [h2, other] = [...document.querySelectorAll('h2')]
    trace(h2!, `${ROOT}/app/pages/index.vue`, 20)
    trace(other!, `${ROOT}/app/pages/index.vue`, 30)
    const anchor = buildAnchor(h2!, undefined, ROOT)

    h2!.textContent = 'Specialists beat generalists'
    document.querySelector('main')!.append(document.querySelector('section')!)
    const wrap = document.createElement('div')
    h2!.replaceWith(wrap)
    wrap.append(h2!)

    expect(findAnchor(anchor, ROOT)).toBe(h2)
  })

  it('shows a deleted element as moved instead of pinning its neighbour (shared v-for source)', () => {
    page('<ul><li>Alpha Corp</li><li>Beta Corp</li><li>Gamma Corp</li></ul>')
    const items = [...document.querySelectorAll('li')]
    items.forEach(li => trace(li, `${ROOT}/app/pages/index.vue`, 125))
    const anchor = buildAnchor(items[1]!, undefined, ROOT)
    expect(anchor.offset).toBe(1)

    items[1]!.remove()

    expect(findAnchor(anchor, ROOT)).toBeNull()
  })

  it('keeps the right repeat when a v-for item is reworded in place', () => {
    page('<ul><li>Alpha Corp</li><li>Beta Corp</li><li>Gamma Corp</li></ul>')
    const items = [...document.querySelectorAll('li')]
    items.forEach(li => trace(li, `${ROOT}/app/pages/index.vue`, 125))
    const anchor = buildAnchor(items[1]!, undefined, ROOT)

    items[1]!.textContent = 'Beta Corporation Ltd'

    expect(findAnchor(anchor, ROOT)).toBe(items[1])
  })
})

describe('pinAt: no scroll listener — the browser scrolls the pin', () => {
  it('sits at the element top-left in DOCUMENT coordinates (absolute), so it scrolls with the page', () => {
    document.body.innerHTML = '<p id="t">x</p>'
    const el = document.getElementById('t')!
    el.getBoundingClientRect = () => ({ left: 100, top: 50 }) as DOMRect
    vi.stubGlobal('scrollY', 400)
    expect(pinAt(el)).toEqual({ position: 'absolute', left: '90px', top: '440px' })
    vi.unstubAllGlobals()
  })

  it('inside a fixed header it is fixed in viewport coordinates (the header does not scroll)', () => {
    document.body.innerHTML = '<nav style="position:fixed"><a id="t">Pricing</a></nav>'
    const el = document.getElementById('t')!
    el.getBoundingClientRect = () => ({ left: 40, top: 70 }) as DOMRect
    vi.stubGlobal('scrollY', 900)
    expect(pinAt(el)).toEqual({ position: 'fixed', left: '30px', top: '60px' })
    vi.unstubAllGlobals()
  })
})
