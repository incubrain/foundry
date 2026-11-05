import { describe, it, expect } from 'vitest'
import { getResponseHeader, readBody } from 'h3'
import type { H3Error, H3Event } from 'h3'
import { readCappedBody, SIGNAL_BODY_MAX_BYTES } from '@incubrain/foundry/modules/events/server/utils/body-cap'
import { makeEvent } from './helpers/h3-event'

const json = { 'content-type': 'application/json' }

/** A POST that declares nothing about its length, then streams `chunks` (and ends, unless `open`). */
function chunkedPost(chunks: string[], { open = false } = {}): H3Event {
  const event = makeEvent({ method: 'POST', url: '/api/v1/webhook', headers: { ...json, 'transfer-encoding': 'chunked' } })
  for (const chunk of chunks) event.node.req.push(chunk)
  if (!open) event.node.req.push(null)
  return event
}

async function thrown(event: H3Event): Promise<H3Error | undefined> {
  try {
    await readCappedBody(event)
  }
  catch (error) {
    return error as H3Error
  }
}

describe('readCappedBody', () => {
  it('caps the body at 128 KiB, the ingest handler’s limit', () => {
    expect(SIGNAL_BODY_MAX_BYTES).toBe(128 * 1024)
  })

  it('leaves a small body for readBody to parse as it always did', async () => {
    const event = makeEvent({ method: 'POST', headers: json, body: JSON.stringify({ formData: { email: 'a@b.co' } }) })

    await readCappedBody(event)

    expect(await readBody(event)).toEqual({ formData: { email: 'a@b.co' } })
  })

  it('treats an empty body as empty, not as an error', async () => {
    const event = makeEvent({ method: 'POST', headers: json, body: '' })

    expect(await thrown(event)).toBeUndefined()
    expect(await readBody(event)).toBeUndefined()
  })

  it('accepts a body of exactly the cap and refuses one byte more', async () => {
    const exact = makeEvent({ method: 'POST', headers: json, body: 'x'.repeat(SIGNAL_BODY_MAX_BYTES) })
    const over = makeEvent({ method: 'POST', headers: json, body: 'x'.repeat(SIGNAL_BODY_MAX_BYTES + 1) })

    expect(await thrown(exact)).toBeUndefined()
    expect((await thrown(over))?.statusCode).toBe(413)
  })

  it('refuses a declared length over the cap without reading a byte', async () => {
    // Never ended: a reader that waited for the body would hang here.
    const event = makeEvent({ method: 'POST', headers: { ...json, 'content-length': String(10 * 1024 * 1024) } })

    const error = await thrown(event)

    expect(error?.statusCode).toBe(413)
    expect(error?.data).toEqual({ issues: ['body:too_large'] })
  })

  it('counts the bytes that arrive, so a lying content-length does not get past it', async () => {
    const event = makeEvent({ method: 'POST', headers: json, body: 'x'.repeat(200 * 1024) })
    event.node.req.headers['content-length'] = '10'

    expect((await thrown(event))?.statusCode).toBe(413)
  })

  it('stops a chunked body at the cap while it is still streaming', async () => {
    // Two 100 KB chunks and no end: only a reader that enforces the cap as it
    // reads can answer, since the stream never finishes.
    const event = chunkedPost(['x'.repeat(100 * 1024), 'x'.repeat(100 * 1024)], { open: true })

    expect((await thrown(event))?.statusCode).toBe(413)
  })

  it('reads a chunked body that stays under the cap', async () => {
    const event = chunkedPost(['{"formData":', '{"email":"a@b.co"}}'])

    await readCappedBody(event)

    expect(await readBody(event)).toEqual({ formData: { email: 'a@b.co' } })
  })

  it('asks for the connection to close, and leaves the socket for the response', async () => {
    const event = chunkedPost(['x'.repeat(200 * 1024)], { open: true })

    await thrown(event)

    expect(getResponseHeader(event, 'connection')).toBe('close')
    // A destroyed request would reset the connection instead of delivering the 413.
    expect(event.node.req.destroyed).toBe(false)
  })
})
