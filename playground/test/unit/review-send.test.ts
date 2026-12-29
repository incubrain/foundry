import { afterEach, describe, expect, it, vi } from 'vitest'
import { isLoopbackOrigin } from '@incubrain/foundry/modules/review/origin'
import { makeApi, type ReviewApi } from '@incubrain/foundry/modules/review/runtime/overlay/api'
import { endOutcome, isHeld, parseState, statusOf } from '@incubrain/foundry/modules/review/runtime/overlay/sitting'
import { pinState } from '@incubrain/foundry/modules/review/runtime/overlay/useAnchors'
import { leave, useFinish } from '@incubrain/foundry/modules/review/runtime/overlay/useFinish'
import type { Thread } from '@incubrain/foundry/modules/review/runtime/overlay/types'

const ctx = { token: 'rv_abc', origin: 'http://localhost:4317', nuxtApp: { hook: () => {} } }
const reply = (status: number, body: unknown) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })

function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('api end / state request shapes', () => {
  it('end: POSTs an empty JSON body with the token, and nothing that picks what runs', async () => {
    const fetchMock = stubFetch().mockResolvedValue(reply(200, { ok: true, threads: 3, run: { id: 'r1', state: 'queued' } }))
    expect(await makeApi(ctx).end()).toEqual({ ok: true, threads: 3, closed: false })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('http://localhost:4317/api/site-review/end')
    expect(init).toMatchObject({ method: 'POST', body: '{}', headers: { 'x-site-review-token': 'rv_abc', 'content-type': 'application/json' } })
  })

  it('end: 409 means nothing open; other failures (500, HTML, offline) are just failed', async () => {
    const fetchMock = stubFetch()
    fetchMock.mockResolvedValueOnce(reply(409, { ok: false, error: 'nothing open' }))
    expect(await makeApi(ctx).end()).toEqual({ ok: false, reason: 'none' })
    fetchMock.mockResolvedValueOnce(reply(500, '<html>boom</html>'))
    expect(await makeApi(ctx).end()).toEqual({ ok: false, reason: 'failed' })
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await makeApi(ctx).end()).toEqual({ ok: false, reason: 'failed' })
  })

  it('state: GETs /state with the token and reads the sitting', async () => {
    const fetchMock = stubFetch().mockResolvedValue(reply(200, { ok: true, sitting: 'verify', open: 0, to_check: 2 }))
    expect(await makeApi(ctx).state()).toEqual({ sitting: 'verify', open: 0, to_check: 2, unsent: 0 })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('http://localhost:4317/api/site-review/state')
    expect(init?.method).toBeUndefined()
    expect(init?.headers).toMatchObject({ 'x-site-review-token': 'rv_abc' })
  })

  it('state: an unknown shape, a refusal or no Polaris answers null (what was known stays)', async () => {
    const fetchMock = stubFetch()
    fetchMock.mockResolvedValueOnce(reply(200, { ok: true, sitting: 'dreaming' }))
    expect(await makeApi(ctx).state()).toBeNull()
    fetchMock.mockResolvedValueOnce(reply(401, { ok: false, error: 'token expired' }))
    expect(await makeApi(ctx).state()).toBeNull()
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await makeApi(ctx).state()).toBeNull()
  })
})

describe('changes: the work done since the last review', () => {
  it('GETs them from where the count started, a commit or a time; a refusal is null, never an empty list', async () => {
    const fetchMock = stubFetch().mockResolvedValueOnce(reply(200, { ok: true, changes: [{ id: 'a' }] }))
    expect(await makeApi(ctx).changes('2026-12-21T13:38:00+05:30')).toEqual([{ id: 'a' }])
    expect(fetchMock.mock.calls[0]![0]).toBe('http://localhost:4317/api/site-review/changes?since=2026-12-21T13%3A38%3A00%2B05%3A30')
    fetchMock.mockResolvedValueOnce(reply(500, { ok: false, error: 'git' }))
    expect(await makeApi(ctx).changes('abc1234')).toBeNull()
    fetchMock.mockResolvedValueOnce(reply(502, 'down'))
    expect(await makeApi(ctx).threads()).toBeNull()
  })
})

describe('sitting → what the overlay needs', () => {
  it('parseState keeps known sittings, clamps counts, and reads what a finish would send', () => {
    expect(parseState({ sitting: 'building', open: 4, to_check: -1, unsent: 1 })).toEqual({ sitting: 'building', open: 4, to_check: 0, unsent: 1 })
    expect(parseState({ sitting: 'reviewing', open: 2 })).toEqual({ sitting: 'reviewing', open: 2, to_check: 0, unsent: 2 })
    expect(parseState(null)).toBeNull()
  })

  it('endOutcome: sent, nothing open, failed', () => {
    expect(endOutcome({ status: 200, body: { ok: true, threads: 2 } })).toEqual({ ok: true, threads: 2, closed: false })
    expect(endOutcome({ status: 409, body: null })).toEqual({ ok: false, reason: 'none' })
    expect(endOutcome(null)).toEqual({ ok: false, reason: 'failed' })
  })

  it('says what an agent is doing, and that what was sent can no longer change', () => {
    const at = (sitting: string) => parseState({ sitting })
    expect(statusOf(at('building'))).toBe('An agent is fixing your comments')
    expect(statusOf(at('blocked'))).toBe('Waiting for your decision in Polaris')
    expect(['reviewing', 'verify', 'done'].map(s => statusOf(at(s)))).toEqual(['', '', ''])
    expect([at('building'), at('blocked'), at('verify'), null].map(isHeld)).toEqual([true, true, false, false])
  })
})

describe('pinState after a fix lands', () => {
  const thread = (over: Partial<Thread['root']>): Thread => ({
    root: { id: 'a', parent: null, ref: 'site:x/', text: 't', status: 'open', anchor: null, at: '', ...over },
    replies: [],
  })

  it('a fix whose element was rewritten is still fixed (checkable), not moved', () => {
    expect(pinState(thread({ status: 'resolved', done_in: 'fix:abc' }), false)).toBe('fixed')
    expect(pinState(thread({}), false)).toBe('moved')
  })

  it('a reopened fix is queued again, or moved when its element is gone', () => {
    expect(pinState(thread({ status: 'answered', done_in: 'fix:abc' }), true)).toBe('queued')
    expect(pinState(thread({ status: 'answered', done_in: 'fix:abc' }), false)).toBe('moved')
  })
})

describe('Finish review', () => {
  const steps = (open: boolean) => ({ unsent: vi.fn(async () => open), changed: vi.fn(async () => {}), found: vi.fn(), done: vi.fn() })
  const apiWith = (over: Partial<ReviewApi>) => ({ end: vi.fn(async () => ({ ok: true as const, threads: 1, closed: true })), reviewLogs: vi.fn(async () => 0), ...over }) as unknown as ReviewApi
  const framed = () => {
    const post = vi.fn()
    vi.stubGlobal('parent', { postMessage: post })
    return post
  }

  it('with nothing for an agent to do: reads no logs, sends nothing, and tells Polaris it is finished', async () => {
    const [api, s, post] = [apiWith({}), steps(false), framed()]
    await useFinish(api, s).finish()
    expect(api.end).not.toHaveBeenCalled()
    expect(api.reviewLogs).not.toHaveBeenCalled()
    expect(s.done).toHaveBeenCalledWith(false)
    expect(post.mock.calls.map(c => c[0].type)).toEqual(['polaris-review:finished', 'polaris-review:ended'])
  })

  it('with comments open: reads the logs, sends once however often it is clicked, then finishes', async () => {
    const [api, s, post] = [apiWith({}), steps(true), framed()]
    const f = useFinish(api, s)
    await Promise.all([f.finish(), f.finish()])
    expect(api.reviewLogs).toHaveBeenCalledOnce()
    expect(api.end).toHaveBeenCalledOnce()
    expect(s.done).toHaveBeenCalledWith(true)
    expect(post).toHaveBeenCalledWith({ type: 'polaris-review:finished' }, '*')
  })

  it('a send Polaris did not take says so and finishes nothing', async () => {
    const [s, post] = [steps(true), framed()]
    const f = useFinish(apiWith({ end: async () => ({ ok: false, reason: 'failed' }) }), s)
    await f.finish()
    expect(f.note.value).toBe('Could not reach Polaris. Try again.')
    expect(f.label.value).toBe('Finish review')
    expect(s.done).not.toHaveBeenCalled()
    expect(post).not.toHaveBeenCalled()
  })

  it('in a tab it closes the tab', () => {
    const close = vi.spyOn(window, 'close').mockImplementation(() => {})
    leave()
    expect(close).toHaveBeenCalledOnce()
  })
})

describe('api: edit, remove, reply before it is sent', () => {
  it('POSTs each to its comment with the token; a refusal (409 once a run holds it) is false', async () => {
    const fetchMock = stubFetch().mockImplementation(async () => reply(200, { ok: true, row: {} }))
    const a = makeApi(ctx)
    expect(await a.edit('c1', 'reworded')).toBe(true)
    expect(await a.remove('c1')).toBe(true)
    expect(await a.reply('c1', 'also the icon', true)).toBe(true)
    expect(fetchMock.mock.calls.map(([u, i]) => [u, i?.body])).toEqual([
      ['http://localhost:4317/api/site-review/comments/c1/edit', '{"text":"reworded"}'],
      ['http://localhost:4317/api/site-review/comments/c1/remove', '{}'],
      ['http://localhost:4317/api/site-review/comments/c1/reply', '{"text":"also the icon","voice":true}'],
    ])
    fetchMock.mockResolvedValueOnce(reply(409, { ok: false, error: 'a run holds it' }))
    expect(await a.edit('c1', 'late')).toBe(false)
  })

  it('end reply: closed is read only when Polaris says true', async () => {
    stubFetch().mockResolvedValue(reply(200, { ok: true, threads: 2, closed: true, focus: 'site-review:x' }))
    expect(await makeApi(ctx).end()).toEqual({ ok: true, threads: 2, closed: true })
  })
})

describe('isLoopbackOrigin', () => {
  it('accepts http loopback hosts with a port', () => {
    for (const o of ['http://localhost:4317', 'http://127.0.0.1:4317', 'http://[::1]:4317']) expect(isLoopbackOrigin(o)).toBe(true)
  })

  it('rejects everything else, including look-alikes, other schemes and extra path/userinfo', () => {
    const bad = [
      '', 'https://localhost:4317', 'http://localhost', 'http://localhost:4317/', 'http://localhost:4317/x',
      'http://evil.com:4317', 'http://localhost.evil.com:4317', 'http://localhost:4317@evil.com',
      'http://evil.com#@localhost:4317', 'http://0.0.0.0:4317', 'http://192.168.1.5:4317', 'http://localhost:4317\n',
    ]
    for (const o of bad) expect(isLoopbackOrigin(o), o).toBe(false)
  })
})
