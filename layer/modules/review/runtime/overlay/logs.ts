// The log watcher's capture: this page's warn/error rows (console/tap.ts) and one load row per page, batched to
// Polaris `POST logs` every 3 s, at 50 rows, and on pagehide (keepalive). Never blocks, recurses or throws.
import { drain } from '../console/tap'
import { watchSlow } from './slow'
import type { ReviewApi } from './api'

export type LogRow = { kind: 'console', level: 'warn' | 'error', text: string, at: string, route: string }
  | { kind: 'load', at: string, route: string }
export const EVERY_MS = 3000
export const MAX_ROWS = 50
const MAX_BYTES = 60_000 // Polaris takes ≤64 KB a body

/** Rows → bodies of ≤ MAX_ROWS rows and ≤ MAX_BYTES each; a row too big on its own is dropped. */
export function chunk(rows: LogRow[]): LogRow[][] {
  const out: LogRow[][] = []
  let part: LogRow[] = []
  let bytes = 0
  for (const row of rows) {
    const size = JSON.stringify(row).length + 1
    if (size > MAX_BYTES) continue
    if (part.length === MAX_ROWS || bytes + size > MAX_BYTES) [part, bytes] = [[], 0]
    if (!part.length) out.push(part)
    part.push(row)
    bytes += size
  }
  return out
}

export function makeBatch(send: (rows: LogRow[], keepalive: boolean) => Promise<unknown>) {
  const rows: LogRow[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  function flush(keepalive = false) {
    clearTimeout(timer)
    timer = undefined
    const parts = chunk(rows.splice(0))
    return Promise.all(parts.map(part => send(part, keepalive).catch(() => null)))
  }
  function push(row: LogRow) {
    rows.push(row)
    if (rows.length >= MAX_ROWS) void flush()
    else timer ??= setTimeout(flush, EVERY_MS)
  }
  return { push, flush }
}

let flushing: () => Promise<unknown> = async () => {}
/** Finish review flushes first, so the log read sees this page's latest rows. */
export const flushLogs = () => flushing()

/** `onPage`: called after each client-side navigation (Nuxt `page:finish`). */
export function startLogs(api: ReviewApi, polaris: string, onPage: (fn: () => void) => void) {
  const batch = makeBatch((rows, keepalive) => api.logs(rows, keepalive))
  let last = ''
  const load = () => {
    if (location.pathname === last) return
    last = location.pathname
    batch.push({ kind: 'load', at: new Date().toISOString(), route: last })
  }
  load()
  onPage(load)
  drain(entry => batch.push({ kind: 'console', ...entry }))
  watchSlow(polaris)
  addEventListener('pagehide', () => void batch.flush(true))
  flushing = () => batch.flush()
}
