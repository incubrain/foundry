// @vitest-environment node
// The preview bridge's pure parts: blocks and matching, drafting a revision, sentences,
// quote spans, and who may send a message.
import { describe, expect, it } from 'vitest'
import { blocksOf, collapse, matchBlock } from '../../../layer/modules/content-source/runtime/bridge/blocks'
import { applyDraft, NEW_CLASS, type Draft } from '../../../layer/modules/content-source/runtime/bridge/draft'
import { parentMessage } from '../../../layer/modules/content-source/runtime/bridge/messages'
import { findSpan, sentenceAt } from '../../../layer/modules/content-source/runtime/bridge/text'
import { htmlToMinimark } from '../../../layer/modules/content-source/runtime/server/html'
import { prefixIds } from '../../../layer/modules/blog/runtime/utils/revisions'
import type { BlogPost } from '../../../layer/modules/blog/runtime/types'

const body = htmlToMinimark('<h2>[A heading]</h2><p>[One]&nbsp;<strong>[two]</strong>.\n  [Three].</p><p>[Twice]</p><blockquote>[Said]</blockquote><ul><li>[a]</li><li>[b]</li></ul><figure><img src="/a.png" alt=""></figure><p>[Twice]</p>')
const post: BlogPost = { path: '/blog/x', title: 'X', publishAt: '2027-01-01T09:00:00Z', body }
const draft = (d: Partial<Draft>): Draft => ({ changes: [], revisedAt: null, note: null, firstNote: null, ...d })
const texts = (p: BlogPost) => blocksOf(p.body).map(b => b.text)

describe('blocks', () => {
  it('counts one block per top-level element, with its collapsed words', () => {
    expect(blocksOf(body).map(b => [b.kind, b.text])).toEqual([
      ['h2', '[A heading]'], ['p', '[One] [two]. [Three].'], ['p', '[Twice]'], ['quote', '[Said]'],
      ['list', '[a] [b]'], ['picture', ''], ['p', '[Twice]'],
    ])
  })
  it('matches whole blocks only, and only one', () => {
    const blocks = blocksOf(body)
    expect(matchBlock(blocks, ' [One]\u00A0[two].\n[Three]. ')?.kind).toBe('p')
    expect(matchBlock(blocks, '[One]')).toBeUndefined()
    expect(matchBlock(blocks, '[Twice]')).toBeUndefined()
    expect(matchBlock(blocks, '')).toBeUndefined()
    expect(collapse('\u00A0a\u00A0\n b ')).toBe('a b')
  })
})

describe('applyDraft', () => {
  const before = JSON.stringify(post)

  it('adds plain paragraphs after a block, in order, and changes nothing else', () => {
    const { post: out, missing } = applyDraft(post, draft({ changes: [
      { after: '[Said]', text: '<b>[new]</b>\n\n**[more]**' },
      { after: '[Said]', text: '[last]' },
    ] }))
    expect(missing).toEqual([])
    expect(texts(out).slice(3, 7)).toEqual(['[Said]', '<b>[new]</b>', '**[more]**', '[last]'])
    const value = (out.body as { value: unknown[] }).value
    expect(value[4]).toEqual(['p', { class: NEW_CLASS }, '<b>[new]</b>'])
    expect(value.filter((_, i) => i < 4 || i > 6)).toEqual((body as { value: unknown[] }).value)
    expect(JSON.stringify(post)).toBe(before)
  })

  it('replaces a paragraph, never anything else, and reports what it could not place', () => {
    const { post: out, missing } = applyDraft(post, draft({ changes: [
      { after: '[One] [two]. [Three].', text: '[instead]', replace: true },
      { after: '[A heading]', text: '[no]', replace: true },
      { after: '[Twice]', text: '[no]' },
      { after: '[gone]', text: '[no]' },
    ] }))
    expect(missing).toEqual(['[A heading]', '[Twice]', '[gone]'])
    expect(texts(out).slice(0, 3)).toEqual(['[A heading]', '[instead]', '[Twice]'])
    expect(texts(out)).not.toContain('[no]')
  })

  it('breaks a line on a single newline, and never replaces a paragraph holding a picture', () => {
    const { post: out } = applyDraft(post, draft({ changes: [{ after: '[Said]', text: ' [a] \r\n[b]\n \n[c]' }] }))
    const value = (out.body as { value: unknown[] }).value
    expect(value.slice(4, 6)).toEqual([['p', { class: NEW_CLASS }, '[a]', ['br', {}], '[b]'], ['p', { class: NEW_CLASS }, '[c]']])
    const pictured = { ...post, body: htmlToMinimark('<p>[Words] <img src="/a.png" alt=""></p><figure><img src="/a.png" alt=""><figcaption>[Caption]</figcaption></figure>') }
    expect(blocksOf(pictured.body).map(b => b.text)).toEqual(['[Words]', ''])
    expect(applyDraft(pictured, draft({ changes: [{ after: '[Words]', text: '[no]', replace: true }] })).missing).toEqual(['[Words]'])
  })

  it('a first revision keeps the first version and puts its row in front', () => {
    const { post: out } = applyDraft(post, draft({ revisedAt: '2027-02-01', note: '[now]', firstNote: '[then]' }))
    expect(out).toMatchObject({ revisedAt: '2027-02-01', firstVersion: body })
    expect(out.revisions).toEqual([{ date: post.publishAt, note: '[then]' }, { date: '2027-02-01', note: '[now]' }])
  })

  it('the same day again replaces that note; a new day adds a row', () => {
    const revised = { ...post, firstVersion: 'kept', revisions: [{ date: '2027-01-01', note: 'first' }, { date: '2027-02-01T00:00:00.000Z', note: 'old' }] }
    const same = applyDraft(revised, draft({ revisedAt: '2027-02-01', note: 'new' })).post
    expect(same.revisions!.map(r => r.note)).toEqual(['first', 'new'])
    expect(same.firstVersion).toBe('kept')
    const later = applyDraft(revised, draft({ revisedAt: '2027-03-01', note: 'later' })).post
    expect(later.revisions!.map(r => r.note)).toEqual(['first', 'old', 'later'])
  })

  it('an empty draft is the post', () => {
    expect(applyDraft(post, draft({})).post).toEqual(post)
  })
})

describe('sentenceAt', () => {
  const text = '[One] is 3.5 long. "[Two]?" [Three]! and a tail'
  it.each([
    [0, '[One] is 3.5 long.'], [10, '[One] is 3.5 long.'], [18, '"[Two]?"'], [24, '"[Two]?"'],
    [30, '[Three]!'], [40, 'and a tail'],
  ])('offset %i', (offset, sentence) => expect(sentenceAt(text, offset)).toBe(sentence))
  it('takes the last sentence past the end, and collapses whitespace', () => {
    expect(sentenceAt('[a].  ', 5)).toBe('[a].')
    expect(sentenceAt('[a]\u00A0\n [b].', 0)).toBe('[a] [b].')
    expect(sentenceAt('', 0)).toBe('')
  })
})

describe('findSpan', () => {
  it('finds a quote across pieces whatever the whitespace', () => {
    expect(findSpan(['Hello  ', 'big\u00A0', 'world.'], 'big world')).toEqual({ start: [1, 0], end: [2, 5] })
    expect(findSpan(['[a]', '[b]'], '[a] [b]')).toEqual({ start: [0, 0], end: [1, 3] })
    expect(findSpan(['abc'], 'x')).toBeNull()
    expect(findSpan(['abc'], '  ')).toBeNull()
  })
})

describe('parentMessage', () => {
  const parent = {}
  const parents = ['http://localhost:4317']
  const event = (over: object = {}) => ({ origin: parents[0]!, source: parent, data: { foundry: 'post-preview', v: 1, type: 'hello' }, ...over })

  it('answers a listed origin in the parent window only', () => {
    expect(parentMessage(event(), parents, parent)).toEqual({ type: 'hello' })
    for (const origin of ['http://localhost:4318', 'http://localhost:4317.evil.test', 'https://localhost:4317', 'http://localhost', 'null']) {
      expect(parentMessage(event({ origin }), parents, parent)).toBeNull()
    }
    expect(parentMessage(event({ source: {} }), parents, parent)).toBeNull()
    expect(parentMessage(event(), [], parent)).toBeNull()
  })

  it('reads only this protocol, and keeps only text', () => {
    expect(parentMessage(event({ data: { type: 'payload-live-preview' } }), parents, parent)).toBeNull()
    expect(parentMessage(event({ data: { foundry: 'post-preview', v: 2, type: 'hello' } }), parents, parent)).toBeNull()
    expect(parentMessage(event({ data: null }), parents, parent)).toBeNull()
    const data = { foundry: 'post-preview', v: 1, type: 'draft', changes: [{ after: 'a', text: 'b', html: 'x' }, { after: 1 }, null], note: 2 }
    expect(parentMessage(event({ data }), parents, parent)).toEqual({ type: 'draft', changes: [{ after: 'a', text: 'b', replace: false }], revisedAt: null, note: null, firstNote: null })
  })
})

describe('prefixIds', () => {
  it('keeps the first version\'s heading anchors apart from the post\'s', () => {
    const out = prefixIds(htmlToMinimark('<h2>Same</h2><div><h3>Deep</h3></div>'), 'first-')
    expect(JSON.stringify(out)).toContain('"id":"first-same"')
    expect(JSON.stringify(out)).toContain('"id":"first-deep"')
  })
})
