import { afterEach, describe, expect, it, vi } from 'vitest'
import { isLoopbackOrigin } from '@incubrain/foundry/modules/review/origin'
import { makeApi, type ReviewApi } from '@incubrain/foundry/modules/review/runtime/overlay/api'
import { canEnd, endNote, endOutcome, parseState, statusOf } from '@incubrain/foundry/modules/review/runtime/overlay/sitting'
import { pinState } from '@incubrain/foundry/modules/review/runtime/overlay/useAnchors'
import { leave, useEnd } from '@incubrain/foundry/modules/review/runtime/overlay/useEnd'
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
    expect(await makeApi(ctx).state()).toEqual({ sitting: 'verify', open: 0, to_check: 2 })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('http://localhost:4317/api/site-review/state')
    expect(init?.method).toBeUndefined()
    expect(init?.headers).toMatchObject({ 'x-site-review-token': 'rv_abc' })
  })

  it('state: an unknown shape, a refusal or no Polaris answers null (the pill then falls back to the pins)', async () => {
    const fetchMock = stubFetch()
    fetchMock.mockResolvedValueOnce(reply(200, { ok: true, sitting: 'dreaming' }))
    expect(await makeApi(ctx).state()).toBeNull()
    fetchMock.mockResolvedValueOnce(reply(401, { ok: false, error: 'token expired' }))
    expect(await makeApi(ctx).state()).toBeNull()
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await makeApi(ctx).state()).toBeNull()
  })
})

describe('sitting → what the pill says', () => {
  it('parseState keeps known sittings and clamps counts', () => {
    expect(parseState({ sitting: 'building', open: 4, to_check: -1 })).toEqual({ sitting: 'building', open: 4, to_check: 0 })
    expect(parseState({ sitting: 'done' })).toEqual({ sitting: 'done', open: 0, to_check: 0 })
    expect(parseState(null)).toBeNull()
  })

  it('blocked: Polaris waits on a decision — the pill says so and End review stays off', () => {
    const blocked = parseState({ sitting: 'blocked', open: 2, to_check: 0 })
    expect(blocked).toEqual({ sitting: 'blocked', open: 2, to_check: 0 })
    expect(statusOf(blocked, true, ['queued'])).toEqual({ tone: 'check', text: 'Waiting on you — decision in Polaris' })
    expect(canEnd(blocked, ['queued'])).toBe(false)
  })

  it('endOutcome / endNote: sent, nothing open, failed', () => {
    expect(endOutcome({ status: 200, body: { ok: true, threads: 2 } })).toEqual({ ok: true, threads: 2, closed: false })
    expect(endNote(endOutcome({ status: 409, body: null }))).toMatch(/^Nothing open/)
    expect(endNote(endOutcome(null))).toMatch(/^Could not reach Polaris/)
    expect(endNote({ ok: true, threads: 1 })).toBe('')
  })

  it('statusOf follows Polaris: fixing → N to check → All checked', () => {
    expect(statusOf({ sitting: 'reviewing', open: 2, to_check: 0 }, false)).toBeNull()
    expect(statusOf({ sitting: 'building', open: 0, to_check: 0 }, false)).toEqual({ tone: 'building', text: 'Sent — fixing…' })
    expect(statusOf({ sitting: 'verify', open: 0, to_check: 3 }, false)).toEqual({ tone: 'check', text: '3 to check' })
    expect(statusOf({ sitting: 'done', open: 0, to_check: 0 }, false)).toEqual({ tone: 'done', text: 'All checked' })
  })

  it('statusOf without Polaris state falls back to what was sent and what the pins show', () => {
    expect(statusOf(null, true)?.text).toBe('Sent — fixing…')
    expect(statusOf(null, false, ['fixed', 'queued', 'fixed'])?.text).toBe('2 to check')
    expect(statusOf(null, false, ['verified', 'verified'])?.text).toBe('All checked')
    expect(statusOf(null, false, [])).toBeNull()
    expect(statusOf(null, false, ['verified', 'queued'])).toBeNull()
  })

  it('canEnd offers the one send while something is open and no run is already fixing', () => {
    expect(canEnd({ sitting: 'reviewing', open: 1, to_check: 0 }, [])).toBe(true)
    expect(canEnd({ sitting: 'reviewing', open: 0, to_check: 0 }, ['queued'])).toBe(false)
    expect(canEnd({ sitting: 'building', open: 2, to_check: 0 }, ['queued'])).toBe(false)
    expect(canEnd({ sitting: 'verify', open: 1, to_check: 2 }, [])).toBe(true)
    expect(canEnd(null, ['queued'])).toBe(true)
    expect(canEnd(null, ['fixed', 'verified'])).toBe(false)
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

describe('useEnd', () => {
  const apiWith = (end: ReviewApi['end']) => ({ end, reviewLogs: async () => 0 }) as unknown as ReviewApi

  it('says so inline when nothing is open, and forgets the note after a few seconds', async () => {
    vi.useFakeTimers()
    const changed = vi.fn()
    const end = useEnd(apiWith(async () => ({ ok: false, reason: 'none' })), changed, vi.fn())
    await end.end()
    expect(end.note.value).toMatch(/^Nothing open/)
    expect(end.sent.value).toBe(false)
    expect(changed).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(6000)
    expect(end.note.value).toBe('')
  })

  it('marks sent on success and refreshes; a second click while sending is ignored', async () => {
    const send = vi.fn<ReviewApi['end']>(async () => ({ ok: true, threads: 2, closed: false }))
    const changed = vi.fn()
    const end = useEnd(apiWith(send), changed, vi.fn())
    await Promise.all([end.end(), end.end()])
    expect(send).toHaveBeenCalledOnce()
    expect(end.sent.value).toBe(true)
    expect(end.note.value).toBe('')
    expect(changed).toHaveBeenCalledOnce()
  })

  it('when Polaris closes the loop (closed), the page ends and leaves: closes the tab, or tells the framing Polaris', async () => {
    const ended = vi.fn()
    const close = vi.spyOn(window, 'close').mockImplementation(() => {})
    const end = useEnd(apiWith(async () => ({ ok: true, threads: 1, closed: true })), vi.fn(), ended)
    await end.end()
    expect(ended).toHaveBeenCalledOnce()
    expect(close).toHaveBeenCalledOnce()
    const post = vi.fn()
    vi.stubGlobal('parent', { postMessage: post })
    leave()
    expect(post).toHaveBeenCalledWith({ type: 'polaris-review:ended' }, '*')
  })
})

describe('api: edit, remove, reply before End review', () => {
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
