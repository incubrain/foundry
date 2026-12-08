import { describe, it, expect } from 'vitest'
import { classifyReferral, classifyReferrerHost } from '@incubrain/foundry/shared/referrers'
import { pageRequestReferral } from '@incubrain/foundry/modules/events/server/utils/page-request'

// product-validator-j9u.1: answer-engine referrers → referral.class on page_request.
describe('classifyReferrerHost', () => {
  it.each([
    ['chatgpt.com', 'chatgpt'],
    ['chat.openai.com', 'chatgpt'],
    ['www.perplexity.ai', 'perplexity'],
    ['claude.ai', 'claude'],
    ['gemini.google.com', 'gemini'],
    ['copilot.microsoft.com', 'copilot'],
  ])('%s is an ai-assistant referral (%s)', (host, source) => {
    expect(classifyReferrerHost(host)).toEqual({ class: 'ai-assistant', source })
  })

  it('does not let gemini.google.com fall into the google search bucket', () => {
    expect(classifyReferrerHost('gemini.google.com').class).toBe('ai-assistant')
    expect(classifyReferrerHost('www.google.com')).toEqual({ class: 'search', source: 'google' })
  })

  it('matches country search domains by label', () => {
    expect(classifyReferrerHost('www.google.co.in')).toEqual({ class: 'search', source: 'google' })
    expect(classifyReferrerHost('bing.com')).toEqual({ class: 'search', source: 'bing' })
    expect(classifyReferrerHost('duckduckgo.com')).toEqual({ class: 'search', source: 'duckduckgo' })
    expect(classifyReferrerHost('search.brave.com')).toEqual({ class: 'search', source: 'brave' })
  })

  it('classifies social hosts and subdomains', () => {
    expect(classifyReferrerHost('t.co')).toEqual({ class: 'social', source: 'x' })
    expect(classifyReferrerHost('old.reddit.com')).toEqual({ class: 'social', source: 'reddit' })
    expect(classifyReferrerHost('l.instagram.com')).toEqual({ class: 'social', source: 'instagram' })
  })

  it('falls back to other with the host as source', () => {
    expect(classifyReferrerHost('blog.example.org')).toEqual({ class: 'other', source: 'blog.example.org' })
  })

  it('does not match a host that only ends with the same letters', () => {
    expect(classifyReferrerHost('notclaude.ai').class).toBe('other')
  })
})

describe('classifyReferral', () => {
  it('returns undefined for direct and same-site traffic', () => {
    expect(classifyReferral({})).toBeUndefined()
    expect(classifyReferral({ referrer: 'https://udmal.com/rooms', selfHost: 'udmal.com' })).toBeUndefined()
    expect(classifyReferral({ referrer: 'https://www.udmal.com/', selfHost: 'udmal.com:443' })).toBeUndefined()
  })

  it('classifies an external referrer from its full URL', () => {
    expect(classifyReferral({ referrer: 'https://chatgpt.com/c/abc', selfHost: 'udmal.com' }))
      .toEqual({ class: 'ai-assistant', source: 'chatgpt' })
  })

  it('uses an answer-engine utm_source when the browser stripped the referrer', () => {
    expect(classifyReferral({ utmSource: 'chatgpt.com' })).toEqual({ class: 'ai-assistant', source: 'chatgpt' })
    expect(classifyReferral({ utmSource: 'newsletter' })).toBeUndefined()
  })

  it('ignores an unparseable referrer', () => {
    expect(classifyReferral({ referrer: 'http://', utmSource: undefined })).toBeUndefined()
  })
})

describe('pageRequestReferral', () => {
  it('reads utm_source from the request path', () => {
    expect(pageRequestReferral('/rooms?utm_source=chatgpt.com', undefined, 'udmal.com'))
      .toEqual({ class: 'ai-assistant', source: 'chatgpt' })
  })

  it('prefers the Referer over utm_source', () => {
    expect(pageRequestReferral('/rooms?utm_source=chatgpt.com', 'https://www.bing.com/', 'udmal.com'))
      .toEqual({ class: 'search', source: 'bing' })
  })

  it('is undefined for a same-site hard navigation', () => {
    expect(pageRequestReferral('/rooms', 'https://udmal.com/', 'udmal.com')).toBeUndefined()
  })
})
