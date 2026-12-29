// Polaris `/api/site-review/*` — the one door the page may knock on. Every call carries the review token.
import { endOutcome, parseState, type EndOutcome, type SiteState } from './sitting'
import type { LogRow } from './logs'
import type { Anchor, Change, ReviewCtx, Row, Thread } from './types'

/** Polaris's log read can take ~2 min; past this, the review finishes as if it found nothing. */
export const LOGS_WAIT_MS = 150_000

export interface ReviewApi {
  /** Every thread on the site (the walk crosses routes; pins filter to this one). Null when Polaris did not answer. */
  threads: () => Promise<Thread[] | null>
  /** The work done since `since`, a commit or a time. Null when Polaris could not say. */
  changes: (since: string) => Promise<Change[] | null>
  add: (c: { route: string, text: string, voice: boolean, anchor: Anchor | null }) => Promise<Row | null>
  transcribe: (audio: Blob) => Promise<{ text: string, took_ms: number | null } | null>
  verify: (id: string, verdict: 'ok' | 'reopen', text?: string) => Promise<boolean>
  /** Before it is sent: reword a comment, drop it, or add more to it as a reply. */
  edit: (id: string, text: string) => Promise<boolean>
  remove: (id: string) => Promise<boolean>
  reply: (id: string, text: string, voice: boolean) => Promise<boolean>
  /** The only send, when a review is finished. Takes no parameters — Polaris decides what runs from the token's site. */
  end: () => Promise<EndOutcome>
  state: () => Promise<SiteState | null>
  /** The log watcher's capture. `keepalive` on pagehide, so the rows outlive the page. */
  logs: (rows: LogRow[], keepalive?: boolean) => Promise<boolean>
  /** One read of the site's terminal + console digest; findings land as threads. Issues added; 0 on none or failure. */
  reviewLogs: () => Promise<number>
}

export function makeApi({ token, origin }: Pick<ReviewCtx, 'token' | 'origin'>): ReviewApi {
  const raw = async (path: string, init: RequestInit = {}) => {
    try {
      const res = await fetch(`${origin}/api/site-review/${path}`, { ...init, headers: { 'x-site-review-token': token, ...init.headers } })
      return { status: res.status, body: await res.json().catch(() => null) }
    }
    catch { return null }
  }
  const call = async (path: string, init?: RequestInit) => {
    const reply = await raw(path, init)
    return reply?.body?.ok ? reply.body : null
  }
  const json = (body: unknown) => ({ headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const post = (path: string, body: unknown) => call(path, { method: 'POST', ...json(body) })
  return {
    threads: async () => (await call('comments'))?.threads ?? null,
    changes: async since => (await call(`changes?since=${encodeURIComponent(since)}`))?.changes ?? null,
    add: async c => (await post('comments', c))?.row ?? null,
    transcribe: async audio => await call('transcribe', { method: 'POST', headers: { 'content-type': audio.type || 'audio/webm' }, body: audio }),
    verify: async (id, verdict, text) => !!(await post(`comments/${id}/verify`, { verdict, text })),
    edit: async (id, text) => !!(await post(`comments/${id}/edit`, { text })),
    remove: async id => !!(await post(`comments/${id}/remove`, {})),
    reply: async (id, text, voice) => !!(await post(`comments/${id}/reply`, { text, voice })),
    end: async () => endOutcome(await raw('end', { method: 'POST', ...json({}) })),
    state: async () => parseState(await call('state')),
    logs: async (rows, keepalive = false) => !!(await call('logs', { method: 'POST', keepalive, ...json({ rows }) })),
    reviewLogs: async () => {
      const body = await call('logs/review', { method: 'POST', signal: AbortSignal.timeout?.(LOGS_WAIT_MS) })
      return typeof body?.added === 'number' && body.added > 0 ? Math.floor(body.added) : 0
    },
  }
}
