import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildAnchor, cssPath, findAnchor } from '@incubrain/foundry/modules/review/runtime/overlay/anchor'
import { relativeFile, resolveSource } from '@incubrain/foundry/modules/review/runtime/overlay/source'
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
