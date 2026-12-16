// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { blocksToMinimark, pageToDoc } from '../../../layer/modules/content-source/runtime/server/blocks'
import { cmsPageToContentPage, pagePath } from '../../../layer/modules/content-source/sources/payload/map'
import { cmsQuery } from '../../../layer/modules/content-source/sources/payload/cms'

const media = (url: string, extra = {}) => ({ url, alt: 'A', filename: 'a.png', mimeType: 'image/png', ...extra })
const value = (blocks: unknown[], site: string[] = ['FixtureSection', 'AboutHero']) => blocksToMinimark(blocks as never, site).value as unknown as unknown[][]

describe('blocksToMinimark', () => {
  it('returns a minimark body', () => {
    expect(blocksToMinimark([])).toEqual({ type: 'minimark', value: [] })
  })

  it('siteComponent: the named component with its JSON props', () => {
    const [node] = value([{ blockType: 'siteComponent', id: 'x', component: 'FixtureSection', props: { title: 'Hi', count: 3, tags: ['a'] } }])
    expect(node).toEqual(['fixture-section', { 'title': 'Hi', ':count': '3', ':tags': '["a"]' }])
  })

  it('a site component under components/content/ may be named by an unknown typed block', () => {
    const [node] = value([{ blockType: 'aboutHero', id: '1', blockName: 'n', title: 'T', ctaLabel: 'Go' }])
    expect(node).toEqual(['about-hero', { title: 'T', ctaLabel: 'Go' }])
  })

  it('the contract table names the component; section renames anchorId and className', () => {
    const [node] = value([{ blockType: 'section', anchorId: 'story', className: 'py-8', title: 'S' }])
    expect(node).toEqual(['section-wrapper', { id: 'story', class: 'py-8', title: 'S' }])
    expect(value([{ blockType: 'pageHero' }])[0]![0]).toBe('page-hero-wrapper')
    expect(value([{ blockType: 'separator' }])[0]![0]).toBe('u-separator')
  })

  it('nested blocks: content is the default slot, others named slots', () => {
    const [node] = value([{
      blockType: 'section',
      title: 'S',
      content: [{ blockType: 'button', link: { label: 'Go', to: '/go', target: '_blank', className: 'x' } }],
      bottom: [{ blockType: 'container', className: 'wrap', content: [{ blockType: 'separator' }] }],
    }])
    expect(node).toEqual(['section-wrapper', { title: 'S' },
      ['u-button', { label: 'Go', to: '/go', target: '_blank', class: 'x' }],
      ['template', { 'v-slot:bottom': '' }, ['div', { class: 'wrap' }, ['u-separator', {}]]],
    ])
  })

  it('x_html becomes a slot and the raw lexical field is dropped', () => {
    const [node] = value([{
      blockType: 'cta',
      title: 'T',
      description: { root: { type: 'root', children: [] } },
      description_html: '<p>Hello <b>you</b></p>',
      actions: [{ blockType: 'button', link: { label: 'Go', to: '/' } }],
    }])
    expect(node).toEqual(['u-page-cta', { title: 'T' },
      ['template', { 'v-slot:description': '' }, ['p', {}, 'Hello ', ['b', {}, 'you']]],
      ['template', { 'v-slot:links': '' }, ['u-button', { label: 'Go', to: '/' }]],
    ])
  })

  it('body_html and quote_html fill the default slot', () => {
    const [node] = value([{ blockType: 'founderQuote', name: 'N', avatar: media('https://cms/a.png'), quote_html: '<p>Q</p>', quote: { root: { type: 'root' } } }])
    expect(node).toEqual(['founder-quote', { name: 'N', avatar: 'https://cms/a.png' }, ['p', {}, 'Q']])
  })

  it('media becomes its url, in props and inside arrays', () => {
    const nodes = value([
      { blockType: 'image', image: media('https://cms/i.png', { alt: 'from media' }), alt: '' },
      { blockType: 'logoBar', logos: [{ image: media('https://cms/l.png'), alt: 'Logo' }] },
      { blockType: 'timelineStrip', milestones: [{ year: '2020', title: 'T', image: media('https://cms/t.png') }] },
      { blockType: 'videoEmbed', url: 'https://youtu.be/x' },
    ])
    expect(nodes[0]).toEqual(['prose-img', { src: 'https://cms/i.png', alt: 'from media' }])
    expect(nodes[1]).toEqual(['logo-bar', { ':logos': JSON.stringify([{ src: 'https://cms/l.png', alt: 'Logo' }]) }])
    expect(nodes[2]![1]).toEqual({ ':milestones': JSON.stringify([{ year: '2020', title: 'T', image: 'https://cms/t.png' }]) })
    expect(nodes[3]).toEqual(['video-iframe', { src: 'https://youtu.be/x' }])
  })

  it('pageGrid cards and carousel items are the default slot', () => {
    const [grid] = value([{ blockType: 'pageGrid', cards: [{ blockType: 'pageCard', title: 'C', image: media('https://cms/c.png'), description_html: '<p>d</p>' }] }])
    expect(grid).toEqual(['u-page-grid', {},
      ['u-page-card', { title: 'C' }, ['nuxt-img', { src: 'https://cms/c.png', alt: 'A' }], ['template', { 'v-slot:description': '' }, ['p', {}, 'd']]],
    ])
  })

  it('prose is its html inline, with no wrapper element', () => {
    const nodes = value([{ blockType: 'prose', body_html: '<h2>Title</h2><p>Text</p>' }])
    expect(nodes).toEqual([['h2', { id: 'title' }, 'Title'], ['p', {}, 'Text']])
  })
})

describe('payload page mapping', () => {
  it('home is /, other slugs are their path', () => {
    expect(pagePath('home')).toBe('/')
    expect(pagePath('about')).toBe('/about')
  })

  it('maps a CMS page to a ContentPage', () => {
    const page = cmsPageToContentPage({
      id: 1, title: 'About', slug: 'about', hero: true, appLayout: 'landing',
      layout: [{ blockType: 'prose', body_html: '<p>x</p>' }],
      meta: { title: 'SEO', description: 'Meta desc', image: media('https://cms/o.png') },
      updatedAt: '2026-01-01',
    })
    expect(page).toEqual({
      path: '/about', title: 'About', description: 'Meta desc', updatedAt: '2026-01-01',
      hero: true, appLayout: 'landing',
      seo: { title: 'SEO', description: 'Meta desc', image: 'https://cms/o.png' },
      blocks: [{ blockType: 'prose', body_html: '<p>x</p>' }],
    })
  })

  it('the doc the catch-all renders carries path, title, hero, seo and a minimark body', () => {
    const doc = pageToDoc(cmsPageToContentPage({ id: 2, title: 'Home', slug: 'home', description: 'D', layout: [{ blockType: 'prose', body_html: '<p>x</p>' }] }))
    expect(doc).toMatchObject({ path: '/', title: 'Home', description: 'D', hero: false, body: { type: 'minimark', value: [['p', {}, 'x']] } })
  })

  it('an empty doc has no blocks and no seo', () => {
    expect(cmsPageToContentPage({ id: 3, title: 'T', slug: 't' })).toMatchObject({ blocks: [], seo: undefined, description: undefined })
  })

  it('page queries are tenant-scoped and published-only', () => {
    const { params } = cmsQuery('pages', 'acme', { 'where[slug][equals]': 'about', 'limit': '1' })
    expect(params.get('where[tenant.slug][equals]')).toBe('acme')
    expect(params.get('where[_status][equals]')).toBe('published')
  })
})

describe('block allowlist', () => {
  const warn = () => vi.spyOn(console, 'warn').mockImplementation(() => {})

  it('drops script, iframe and unknown components, with a warning naming them', () => {
    const spy = warn()
    const nodes = value([
      { blockType: 'siteComponent', component: 'script', props: {} },
      { blockType: 'siteComponent', component: 'iframe', props: { src: 'https://evil' } },
      { blockType: 'siteComponent', component: 'NotMine', props: {} },
      { blockType: 'whatever', x: 1 },
      { blockType: 'section', title: 'ok' },
    ])
    expect(nodes.map(n => n[0])).toEqual(['section-wrapper'])
    expect(spy.mock.calls.map(c => String(c[0])).join('\n')).toMatch(/script.*iframe.*not-mine.*whatever/s)
    spy.mockRestore()
  })

  it('a dropped block inside a block list is dropped, its siblings stay', () => {
    const spy = warn()
    const [node] = value([{ blockType: 'section', content: [{ blockType: 'siteComponent', component: 'script', props: {} }, { blockType: 'separator' }] }])
    expect(node).toEqual(['section-wrapper', {}, ['u-separator', {}]])
    spy.mockRestore()
  })

  it('drops onClick, v-html, style, innerHTML and their bound forms', () => {
    const [node] = value([{ blockType: 'siteComponent', component: 'FixtureSection', props: {
      'onClick': 'x()', 'ONMOUSEOVER': 'x()', 'v-html': '<b>', ':onClick': 'x', ':v-html': 'x', 'style': 'a:b', 'innerHTML': '<i>', 'textContent': 't', 'title': 'kept',
    } }])
    expect(node).toEqual(['fixture-section', { title: 'kept' }])
  })

  it('drops URL props that are not http(s), relative, anchor, mailto or tel', () => {
    const [node] = value([{ blockType: 'siteComponent', component: 'FixtureSection', props: {
      'href': ' JavaScript:alert(1)', 'src': 'data:text/html,x', 'to': 'vbscript:x', 'url': 'file:///etc', ':href': '"javascript:x"',
      'links': [{ to: 'javascript:x', label: 'L' }, { to: '/ok' }],
    } }])
    expect(node).toEqual(['fixture-section', { ':links': '[{"label":"L"},{"to":"/ok"}]' }])
  })

  it('still renders allowed URLs and components', () => {
    const urls = ['https://a.example/x', 'http://a', '/rel', '#top', 'mailto:a@b.c', 'tel:+1', 'HTTPS://A']
    for (const href of urls) {
      expect(value([{ blockType: 'button', link: { href, label: 'Go' } }])[0]).toEqual(['u-button', { href, label: 'Go' }])
    }
    expect(value([{ blockType: 'image', image: 'https://cms/a.png', alt: 'a' }])[0]).toEqual(['prose-img', { src: 'https://cms/a.png', alt: 'a' }])
  })

  it('a site component not in the site list is dropped', () => {
    const spy = warn()
    expect(value([{ blockType: 'siteComponent', component: 'FixtureSection', props: {} }], [])).toEqual([])
    spy.mockRestore()
  })
})
