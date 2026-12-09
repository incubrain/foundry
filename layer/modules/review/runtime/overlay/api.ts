// Polaris `/api/site-review/*` — the one door the page may knock on. Every call carries the review token.
import { endOutcome, parseState, type EndOutcome, type SiteState } from './sitting'
import type { Anchor, ReviewCtx, Row, Thread } from './types'

export interface ReviewApi {
  threads: (route: string) => Promise<Thread[]>
  add: (c: { route: string, text: string, voice: boolean, anchor: Anchor }) => Promise<Row | null>
  transcribe: (audio: Blob) => Promise<{ text: string, took_ms: number | null } | null>
  verify: (id: string, verdict: 'ok' | 'reopen', text?: string) => Promise<boolean>
  /** "End review": the only send. Takes no parameters — Polaris decides what runs from the token's site. */
  end: () => Promise<EndOutcome>
  state: () => Promise<SiteState | null>
}

export function makeApi({ token, origin }: ReviewCtx): ReviewApi {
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
    threads: async route => (await call(`comments?route=${encodeURIComponent(route)}`))?.threads ?? [],
    add: async c => (await post('comments', c))?.row ?? null,
    transcribe: async audio => await call('transcribe', { method: 'POST', headers: { 'content-type': audio.type || 'audio/webm' }, body: audio }),
    verify: async (id, verdict, text) => !!(await post(`comments/${id}/verify`, { verdict, text })),
    end: async () => endOutcome(await raw('end', { method: 'POST', ...json({}) })),
    state: async () => parseState(await call('state')),
  }
}
