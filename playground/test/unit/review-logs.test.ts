import { afterEach, describe, expect, it, vi } from 'vitest'
import { installForwarder } from '@incubrain/foundry/modules/review/runtime/console/forward'
import { drain, type Entry } from '@incubrain/foundry/modules/review/runtime/console/tap'
import { makeApi, type ReviewApi } from '@incubrain/foundry/modules/review/runtime/overlay/api'
import { chunk, makeBatch, MAX_ROWS, type LogRow } from '@incubrain/foundry/modules/review/runtime/overlay/logs'
import { slowText } from '@incubrain/foundry/modules/review/runtime/overlay/slow'
import { fromLogs, type Row } from '@incubrain/foundry/modules/review/runtime/overlay/types'
import { logsNote, useFinish } from '@incubrain/foundry/modules/review/runtime/overlay/useFinish'

const POLARIS = 'http://localhost:4317'
const row = (text = 'boom'): LogRow => ({ kind: 'console', level: 'error', text, at: '2026-12-11T00:00:00.000Z', route: '/' })

afterEach(() => {
  drain(null)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('capture: forwarder → tap', () => {
  function tabWin() {
    const original = { log: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }
    const win = { parent: {}, location: { pathname: '/pricing' }, console: { ...original } as unknown as Console, addEventListener: vi.fn() }
    win.parent = win
    return win
  }

  it('in a tab with a token: installs, holds warn/error (not log) until the overlay drains, then streams', () => {
    const win = tabWin()
    expect(installForwarder(win as never, true)).toBe(true)
    win.console.log('quiet')
    win.console.warn('slow', { a: 1 })
    const got: Entry[] = []
    drain(e => got.push(e))
    expect(got).toEqual([{ level: 'warn', text: 'slow {"a":1}', at: expect.any(String), route: '/pricing' }])
    win.console.error('late')
    expect(got.map(e => e.text)).toEqual(['slow {"a":1}', 'late'])
  })

  it('without a token or a frame it stays off', () => {
    expect(installForwarder(tabWin() as never)).toBe(false)
  })
})

describe('batch', () => {
  it('chunks to ≤50 rows and ≤60 KB a body, dropping a row too big alone', () => {
    expect(chunk(Array.from({ length: 120 }, () => row())).map(p => p.length)).toEqual([50, 50, 20])
    const parts = chunk(Array.from({ length: 30 }, () => row('x'.repeat(4000))))
    expect(parts.every(p => JSON.stringify(p).length <= 61_000)).toBe(true)
    expect(parts.flat()).toHaveLength(30)
    expect(chunk([row('x'.repeat(70_000)), row()])).toEqual([[row()]])
  })

  it('sends every 3 s, at once at 50 rows, keepalive on pagehide; a failed send never throws', async () => {
    vi.useFakeTimers()
    const send = vi.fn(async () => {
      throw new Error('offline')
    })
    const batch = makeBatch(send)
    batch.push(row())
    expect(send).not.toHaveBeenCalled()
    vi.advanceTimersByTime(3000)
    expect(send).toHaveBeenLastCalledWith([row()], false)
    for (let i = 0; i < MAX_ROWS; i++) batch.push(row())
    expect(send).toHaveBeenCalledTimes(2)
    batch.push(row())
    await expect(batch.flush(true)).resolves.toBeDefined()
    expect(send).toHaveBeenLastCalledWith([row()], true)
  })
})

describe('slow requests', () => {
  it('over 2 s → a [slow-request] warn, same-origin names shortened; Polaris calls skipped', () => {
    const here = 'http://localhost:3000'
    expect(slowText({ name: `${here}/api/plans?x=1`, duration: 2345.6 }, POLARIS, here)).toBe('[slow-request] /api/plans?x=1 2346ms')
    expect(slowText({ name: 'https://cdn.example/a.js', duration: 3000 }, POLARIS, here)).toBe('[slow-request] https://cdn.example/a.js 3000ms')
    expect(slowText({ name: `${here}/`, duration: 2000 }, POLARIS, here)).toBeNull()
    expect(slowText({ name: `${POLARIS}/api/site-review/logs/review`, duration: 90_000 }, POLARIS, here)).toBeNull()
  })
})

describe('api: logs', () => {
  it('posts {rows} (keepalive when asked) and reads how many findings the log read added', async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ ok: true, added: 3, kept: 1 })))
    vi.stubGlobal('fetch', fetch)
    const api = makeApi({ token: 'rv_abc', origin: POLARIS, nuxtApp: { hook: () => {} } })
    expect(await api.logs([row()], true)).toBe(true)
    const [url, init] = fetch.mock.calls[0]!
    expect(url).toBe(`${POLARIS}/api/site-review/logs`)
    expect(init).toMatchObject({ method: 'POST', keepalive: true, headers: { 'x-site-review-token': 'rv_abc' } })
    expect(JSON.parse(init!.body as string)).toEqual({ rows: [row()] })
    expect(await api.reviewLogs()).toBe(3)
    expect(fetch.mock.calls[1]![0]).toBe(`${POLARIS}/api/site-review/logs/review`)
    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ ok: false, error: 'model down' })))
    expect(await api.reviewLogs()).toBe(0)
  })
})

describe('Finish review reads the logs once', () => {
  it('found some: they join the comments and nothing is sent; the next click sends without reading again', async () => {
    const end = vi.fn<ReviewApi['end']>(async () => ({ ok: true, threads: 2, closed: true }))
    const reviewLogs = vi.fn(async () => 2)
    const steps = { unsent: async () => true, changed: vi.fn(async () => {}), found: vi.fn(), done: vi.fn() }
    vi.stubGlobal('parent', { postMessage: vi.fn() })
    const f = useFinish({ end, reviewLogs } as unknown as ReviewApi, steps)
    const first = f.finish()
    expect(f.busy.value).toBe(true)
    await first
    expect(steps.found).toHaveBeenCalledOnce()
    expect(end).not.toHaveBeenCalled()
    expect(f.note.value).toBe(logsNote(2))
    expect(f.note.value).toBe('2 problems from the site’s logs joined your comments. Delete any you don’t want, then finish.')
    await f.finish()
    expect(reviewLogs).toHaveBeenCalledOnce()
    expect(end).toHaveBeenCalledOnce()
    expect(steps.done).toHaveBeenCalledWith(true)
  })

  it('one problem reads as one', () => {
    expect(logsNote(1)).toMatch(/^1 problem from/)
  })
})

describe('from logs', () => {
  it('chips a root whose note starts with logs:', () => {
    const root = { note: 'logs:hydration-mismatch' } as Row
    expect(fromLogs(root)).toBe(true)
    expect(fromLogs({ ...root, note: undefined })).toBe(false)
  })
})
