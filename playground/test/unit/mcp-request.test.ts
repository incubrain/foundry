import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import * as h3 from 'h3'
import {
  isMcpRequest,
  extractMcpToolCalls,
  captureMcpRequest,
} from '@incubrain/foundry/server/utils/mcp-request'
import { captureMcpToolCall } from '@incubrain/foundry/server/utils/mcp-signal'
import { SIGNAL_BODY_MAX_BYTES } from '@incubrain/foundry/modules/events/server/utils/body-cap'
import { makeEvent } from './helpers/h3-event'

vi.mock('@incubrain/foundry/server/utils/mcp-signal', () => ({ captureMcpToolCall: vi.fn() }))

describe('isMcpRequest', () => {
  it('accepts a POST to the default /mcp route', () => {
    expect(isMcpRequest('POST', '/mcp')).toBe(true)
  })

  it('accepts a POST to a named /mcp/<handler> route', () => {
    expect(isMcpRequest('POST', '/mcp/docs')).toBe(true)
  })

  it('is case-insensitive on the method', () => {
    expect(isMcpRequest('post', '/mcp')).toBe(true)
  })

  it('keeps the query string out of the decision', () => {
    expect(isMcpRequest('POST', '/mcp?foo=bar')).toBe(true)
  })

  it('rejects a GET (the SSE stream / deeplink / badge routes)', () => {
    expect(isMcpRequest('GET', '/mcp')).toBe(false)
    expect(isMcpRequest('GET', '/mcp/deeplink')).toBe(false)
    expect(isMcpRequest('GET', '/mcp/badge.svg')).toBe(false)
  })

  it('rejects a DELETE (session termination)', () => {
    expect(isMcpRequest('DELETE', '/mcp')).toBe(false)
  })

  it('rejects unrelated routes', () => {
    expect(isMcpRequest('POST', '/api/v1/webhook')).toBe(false)
    expect(isMcpRequest('POST', '/api/_signals/ingest')).toBe(false)
    expect(isMcpRequest('POST', '/mcpx')).toBe(false)
  })
})

describe('extractMcpToolCalls', () => {
  it('extracts a single tools/call message', () => {
    const body = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list-pages', arguments: {} } }

    expect(extractMcpToolCalls(body)).toEqual([{ tool: 'list-pages', args: {} }])
  })

  it('carries the call arguments through untouched', () => {
    const body = {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'get-page', arguments: { path: '/en/getting-started' } },
    }

    expect(extractMcpToolCalls(body)).toEqual([
      { tool: 'get-page', args: { path: '/en/getting-started' } },
    ])
  })

  it('defaults to an empty args object when arguments is missing', () => {
    const body = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list-pages' } }

    expect(extractMcpToolCalls(body)).toEqual([{ tool: 'list-pages', args: {} }])
  })

  it('extracts every tools/call in a batch, in order', () => {
    const body = [
      { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list-pages', arguments: {} } },
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'get-page', arguments: { path: '/a' } } },
    ]

    expect(extractMcpToolCalls(body)).toEqual([
      { tool: 'list-pages', args: {} },
      { tool: 'get-page', args: { path: '/a' } },
    ])
  })

  it('ignores non-tools/call methods in a batch (initialize, tools/list, notifications)', () => {
    const body = [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'list-pages', arguments: {} } },
    ]

    expect(extractMcpToolCalls(body)).toEqual([{ tool: 'list-pages', args: {} }])
  })

  it('ignores a JSON-RPC response mixed into a batch', () => {
    const body = [
      { jsonrpc: '2.0', id: 1, result: { ok: true } },
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list-pages', arguments: {} } },
    ]

    expect(extractMcpToolCalls(body)).toEqual([{ tool: 'list-pages', args: {} }])
  })

  it('returns nothing for a tools/call with a missing or blank name', () => {
    expect(extractMcpToolCalls({ method: 'tools/call', params: {} })).toEqual([])
    expect(extractMcpToolCalls({ method: 'tools/call', params: { name: '' } })).toEqual([])
    expect(extractMcpToolCalls({ method: 'tools/call', params: { name: 42 } })).toEqual([])
  })

  it('reduces a non-object arguments value to an empty object rather than throwing', () => {
    const body = { method: 'tools/call', params: { name: 'list-pages', arguments: 'not-an-object' } }

    expect(extractMcpToolCalls(body)).toEqual([{ tool: 'list-pages', args: {} }])
  })

  it('returns nothing for malformed or empty bodies', () => {
    expect(extractMcpToolCalls(null)).toEqual([])
    expect(extractMcpToolCalls(undefined)).toEqual([])
    expect(extractMcpToolCalls('not json')).toEqual([])
    expect(extractMcpToolCalls(42)).toEqual([])
    expect(extractMcpToolCalls([])).toEqual([])
    expect(extractMcpToolCalls([null, 'x', 42])).toEqual([])
  })

  it('caps the number of messages a single batch can contribute', () => {
    const body = Array.from({ length: 200 }, (_, i) => ({
      jsonrpc: '2.0',
      id: i,
      method: 'tools/call',
      params: { name: 'list-pages', arguments: {} },
    }))

    expect(extractMcpToolCalls(body).length).toBeLessThan(200)
  })
})

describe('captureMcpRequest', () => {
  const call = (name: string, args: Record<string, unknown> = {}) =>
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })
  const post = (body: string) =>
    makeEvent({ method: 'POST', url: '/mcp', headers: { 'content-type': 'application/json' }, body })

  beforeAll(() => {
    // The middleware reaches for Nitro auto-imports; hand it the real h3 ones.
    vi.stubGlobal('readBody', h3.readBody)
    vi.stubGlobal('getHeader', h3.getHeader)
  })

  beforeEach(() => {
    vi.mocked(captureMcpToolCall).mockClear()
  })

  it('captures a tool call whose body is within the cap', async () => {
    await captureMcpRequest(post(call('get-page', { path: '/a' })))

    expect(captureMcpToolCall).toHaveBeenCalledTimes(1)
    expect(captureMcpToolCall).toHaveBeenCalledWith('get-page', { path: '/a' }, expect.anything())
  })

  it('skips a body over the cap — without reading it, so mcp-toolkit still gets the whole thing', async () => {
    const event = post(call('x'.repeat(SIGNAL_BODY_MAX_BYTES)))

    await captureMcpRequest(event)

    expect(captureMcpToolCall).not.toHaveBeenCalled()
    expect((await h3.readRawBody(event, false))!.length).toBeGreaterThan(SIGNAL_BODY_MAX_BYTES)
  })

  it('skips a body that declares no length (chunked) rather than reading it unbounded', async () => {
    const event = makeEvent({ method: 'POST', url: '/mcp', headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked' } })
    event.node.req.push(call('get-page'))
    // Never ended: a read would hang.

    await captureMcpRequest(event)

    expect(captureMcpToolCall).not.toHaveBeenCalled()
  })
})
