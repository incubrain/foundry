// @vitest-environment nuxt
//
// product-validator-j9u.4: Article + author Person from post frontmatter,
// merged into the page's schema graph. The schema-org helpers are mocked via
// `mockNuxtImport` (see useOrganizationSchema.nuxt.spec.ts for why).
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref, unref } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { articleFromPost, articleSchemaInput, useArticleSchema } from '@incubrain/foundry/app/composables/useArticleSchema'

type Node = Record<string, unknown> & { '@type': string }

const { emitted } = vi.hoisted(() => ({ emitted: [] as unknown[] }))

mockNuxtImport('useSchemaOrg', () => (nodes: unknown) => emitted.push(nodes))
mockNuxtImport('defineArticle', () => (input: Record<string, unknown> = {}) => ({ '@type': 'Article', ...input }))
mockNuxtImport('definePerson', () => (input: Record<string, unknown> = {}) => ({ '@type': 'Person', ...input }))

const post = {
  title: 'How Udmal books on WhatsApp',
  description: 'A prefilled link beats a form.',
  image: '/og/udmal.png',
  date: '2026-11-02',
  updated: '2026-12-01',
  author: { name: 'Drew', url: 'https://example.com/drew', sameAs: ['https://x.com/example'] },
}

beforeEach(() => {
  emitted.length = 0
})

describe('articleSchemaInput', () => {
  it('maps title, dates and author; dateModified comes from updated', () => {
    const input = articleSchemaInput(post)!
    expect(input.article).toEqual({
      headline: post.title,
      description: post.description,
      image: post.image,
      datePublished: '2026-11-02T00:00:00.000Z',
      dateModified: '2026-12-01T00:00:00.000Z',
    })
    expect(input.author).toEqual(post.author)
  })

  it('falls back to datePublished when there is no updated date', () => {
    expect(articleSchemaInput({ title: 'x', date: '2026-11-02' })!.article.dateModified).toBe('2026-11-02T00:00:00.000Z')
  })

  it('returns null for an undated page — it is not a post', () => {
    expect(articleSchemaInput({ title: 'About' })).toBeNull()
    expect(articleSchemaInput(null)).toBeNull()
    expect(articleSchemaInput({ title: 'Bad date', date: 'not a date' })).toBeNull()
  })
})

describe('useArticleSchema', () => {
  const nodes = () => unref(emitted[0] as Node[] | { value: Node[] }) as Node[]

  it('emits Article linked to its author Person', () => {
    useArticleSchema(post)

    expect(nodes().map(n => n['@type'])).toEqual(['Article', 'Person'])
    expect((nodes()[0]!.author as Node).name).toBe('Drew')
  })

  it('emits an Article without author when frontmatter names none', () => {
    useArticleSchema({ title: 'x', date: '2026-11-02' })

    expect(nodes().map(n => n['@type'])).toEqual(['Article'])
  })

  it('follows a reactive page (a layout can outlive a route change)', () => {
    const page = ref<typeof post | null>(null)
    useArticleSchema(page)
    expect(nodes()).toEqual([])

    page.value = post
    expect(nodes().map(n => n['@type'])).toEqual(['Article', 'Person'])
  })
})

describe('articleFromPost: plain posts without frontmatter (blog, Payload)', () => {
  it('maps publishAt, updatedAt, image and the byline author', () => {
    const post = {
      title: 'Launch notes',
      description: 'What shipped.',
      publishAt: '2026-11-02T09:00:00Z',
      updatedAt: '2026-11-05T09:00:00Z',
      author: 'Drew',
      image: { src: '/og/launch.png', alt: 'Launch' },
    }

    const input = articleSchemaInput(articleFromPost(post))!
    expect(input.article).toMatchObject({
      headline: 'Launch notes',
      image: '/og/launch.png',
      datePublished: '2026-11-02T09:00:00.000Z',
      dateModified: '2026-11-05T09:00:00.000Z',
    })
    expect(input.author).toEqual({ name: 'Drew' })
  })
})
