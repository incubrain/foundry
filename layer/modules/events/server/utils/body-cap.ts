import { createError, getHeader, setResponseHeader } from 'h3'
import type { H3Event } from 'h3'

/**
 * Largest request body the public signal-capture routes will read: the ingest
 * handler's cap, shared so the webhook and the MCP capture middleware can't
 * drift from it. A form submission or a tool call is bytes, not megabytes.
 */
export const SIGNAL_BODY_MAX_BYTES = 128 * 1024

/**
 * Read a request body under a byte cap, then leave it where h3 looks for a
 * pre-read one (`req.rawBody`) so the handler's own `readBody()` is free and
 * parses exactly as it always did.
 *
 * Two checks, because neither alone holds. A declared `content-length` over the
 * cap is refused before a byte is read; but a chunked request declares nothing,
 * so the bytes are counted as they arrive and the read stops the moment the cap
 * is crossed — the oversized body is never buffered. Throws 413 tagged
 * `body:too_large`, like the ingest handler, so the error hook records it.
 */
export async function readCappedBody(event: H3Event, maxBytes = SIGNAL_BODY_MAX_BYTES): Promise<void> {
  const tooLarge = () => {
    // Otherwise a client still streaming megabytes keeps the socket busy after the 413.
    setResponseHeader(event, 'connection', 'close')
    return createError({
      statusCode: 413,
      statusMessage: `Signal payload too large: limit is ${maxBytes} bytes`,
      data: { issues: ['body:too_large'] },
    })
  }

  if (Number(getHeader(event, 'content-length')) > maxBytes) throw tooLarge()

  const req = event.node.req as typeof event.node.req & { rawBody?: Buffer }
  const chunks: Buffer[] = []
  let size = 0
  // `destroyOnReturn: false`: leaving a plain `for await` early destroys the
  // socket, and the client would get a reset instead of the 413.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBytes) throw tooLarge()
    chunks.push(chunk)
  }
  req.rawBody = Buffer.concat(chunks)
}
