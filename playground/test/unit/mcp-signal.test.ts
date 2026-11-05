import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import * as h3 from 'h3'
import { appendSignal } from '@incubrain/foundry/modules/events/server/utils/signal-buffer'
import { captureMcpToolCall, summariseToolArgs } from '@incubrain/foundry/server/utils/mcp-signal'
import { makeEvent } from './helpers/h3-event'

vi.mock('@incubrain/foundry/modules/events/server/utils/signal-buffer', () => ({
  appendSignal: vi.fn(async (row: unknown) => row),
}))

describe('summariseToolArgs', () => {
  it('renders scalar arguments as strings', () => {
    expect(summariseToolArgs({ path: '/en/getting-started', limit: 5, deep: true }))
      .toEqual({ path: '/en/getting-started', limit: '5', deep: 'true' })
  })

  it('returns an empty summary for a tool with no arguments', () => {
    expect(summariseToolArgs()).toEqual({})
    expect(summariseToolArgs({})).toEqual({})
  })

  it('drops null and undefined values rather than stringifying them', () => {
    expect(summariseToolArgs({ since: undefined, until: null, path: '/a' }))
      .toEqual({ path: '/a' })
  })

  it('reduces objects and arrays to a type marker, never their content', () => {
    const summary = summariseToolArgs({ filters: { a: 1 }, paths: ['/a', '/b'] })

    expect(summary.filters).toBe('[object]')
    expect(summary.paths).toBe('[array:2]')
  })

  it('truncates a long value so one call cannot bloat a buffered row', () => {
    const summary = summariseToolArgs({ path: 'x'.repeat(500) })

    expect(summary.path!.length).toBe(201)
    expect(summary.path!.endsWith('…')).toBe(true)
  })

  it('caps the number of keys it copies', () => {
    const args = Object.fromEntries(
      Array.from({ length: 25 }, (_, i) => [`k${i}`, i]),
    )

    expect(Object.keys(summariseToolArgs(args))).toHaveLength(10)
  })
})

describe('captureMcpToolCall', () => {
  const stored = () => (vi.mocked(appendSignal).mock.calls[0]![0] as { data: { tool: string, userAgent: string | null } }).data

  beforeAll(() => {
    vi.stubGlobal('getHeader', h3.getHeader)
  })

  beforeEach(() => {
    vi.mocked(appendSignal).mockClear()
  })

  it('stores a normal tool name and User-Agent as sent', () => {
    captureMcpToolCall('get-page', {}, makeEvent({ method: 'POST', url: '/mcp', headers: { 'user-agent': 'claude-code/2.1' } }))

    expect(stored()).toMatchObject({ tool: 'get-page', userAgent: 'claude-code/2.1' })
  })

  it('truncates the tool name and the User-Agent, which arrive unchecked off the wire', () => {
    const event = makeEvent({ method: 'POST', url: '/mcp', headers: { 'user-agent': 'u'.repeat(10_000) } })

    captureMcpToolCall('t'.repeat(10 * 1024 * 1024), {}, event)

    expect(stored().tool).toBe('t'.repeat(128))
    expect(stored().userAgent).toBe('u'.repeat(512))
  })

  it('records a missing User-Agent as null', () => {
    captureMcpToolCall('get-page', {}, makeEvent({ method: 'POST', url: '/mcp' }))
    expect(stored().userAgent).toBeNull()

    vi.mocked(appendSignal).mockClear()
    captureMcpToolCall('get-page')
    expect(stored().userAgent).toBeNull()
  })
})
