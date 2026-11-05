// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { cardMeta, longDate, postLabels, postType, readTimeLabel } from '@incubrain/foundry/modules/blog/runtime/utils/meta'

const copy = {
  types: { 'opinion': 'Opinion', 'guide': 'Workflow guides', 'open-source': 'Open source' },
  pillars: { 'ai-founder': 'The AI founder' },
}
const post = {
  path: '/blog/x',
  title: 'X',
  publishAt: '2026-11-05T09:00:00Z',
  tags: ['ai-founder', 'opinion'],
  readTime: 4,
}

describe('postType / postLabels', () => {
  it('takes the first labelled tag of each map, type before pillar', () => {
    expect(postType(post, copy)).toBe('opinion')
    expect(postLabels(post, copy)).toEqual(['Opinion', 'The AI founder'])
    expect(postLabels({ tags: ['guide'] }, copy)).toEqual(['Workflow guides'])
  })

  it('labels nothing without maps or tags, and ignores inherited keys', () => {
    expect(postType(post, {})).toBeUndefined()
    expect(postLabels({}, copy)).toEqual([])
    expect(postLabels({ tags: ['constructor', 'toString'] }, copy)).toEqual([])
  })
})

describe('cardMeta', () => {
  it('joins type, pillar, long UTC date and read time', () => {
    expect(cardMeta(post, copy, { readTime: true, locale: 'en-GB' }))
      .toBe('Opinion · The AI founder · 5 November 2026 · 4 min read')
  })

  it('leaves the card alone (undefined) when there is nothing beyond the date', () => {
    expect(cardMeta(post, {}, { readTime: false })).toBeUndefined()
    expect(cardMeta({ ...post, readTime: undefined }, {}, { readTime: true })).toBeUndefined()
  })

  it('shows read time alone when only that is on', () => {
    expect(cardMeta(post, {}, { readTime: true, locale: 'en' })).toBe('November 5, 2026 · 4 min read')
  })
})

describe('longDate / readTimeLabel', () => {
  it('formats in UTC, so a late-UTC instant keeps its day', () => {
    expect(longDate('2026-11-05T23:59:00Z', 'en-GB')).toBe('5 November 2026')
    expect(longDate('not a date')).toBe('not a date')
  })

  it('says nothing for a missing read time', () => {
    expect(readTimeLabel(3)).toBe('3 min read')
    expect(readTimeLabel(undefined)).toBeUndefined()
  })
})
