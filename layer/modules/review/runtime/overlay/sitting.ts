// Pure mapping from what Polaris says (and what the pins show) to what the pill says. No DOM, no fetch.
import type { PinState } from './types'

// Where this site's review stands: commenting → an agent is fixing → fixes wait on you → all checked.
// `blocked`: the fix run left only human-gated work; it waits on a decision in the Polaris Inbox.
export type Sitting = 'reviewing' | 'building' | 'blocked' | 'verify' | 'done'
export interface SiteState { sitting: Sitting, open: number, to_check: number }
/** `closed`: Polaris is stopping this dev server and has raised itself — the page is done. */
export type EndOutcome = { ok: true, threads: number, closed: boolean } | { ok: false, reason: 'none' | 'failed' }
export interface Status { tone: 'building' | 'check' | 'done', text: string }

const SITTINGS: Sitting[] = ['reviewing', 'building', 'blocked', 'verify', 'done']
const count = (n: unknown) => (typeof n === 'number' && n > 0 ? Math.floor(n) : 0)

/** `GET /api/site-review/state` body → state, or null when it is not the shape we know. */
export function parseState(body: { sitting?: unknown, open?: unknown, to_check?: unknown } | null): SiteState | null {
  const sitting = SITTINGS.find(s => s === body?.sitting)
  return sitting ? { sitting, open: count(body?.open), to_check: count(body?.to_check) } : null
}

/** `POST /api/site-review/end` reply → outcome. 409 = nothing open to send. */
export function endOutcome(reply: { status: number, body: { ok?: boolean, threads?: unknown, closed?: unknown } | null } | null): EndOutcome {
  if (reply?.body?.ok) return { ok: true, threads: count(reply.body.threads), closed: reply.body.closed === true }
  return { ok: false, reason: reply?.status === 409 ? 'none' : 'failed' }
}

/** The pill's status chip. Without Polaris' state (older Polaris) it falls back to what this page's pins and `sent` say. */
export function statusOf(state: SiteState | null, sent: boolean, pins: PinState[] = []): Status | null {
  const building: Status = { tone: 'building', text: 'Sent — fixing…' }
  const check = (n: number): Status => ({ tone: 'check', text: `${n} to check` })
  const done: Status = { tone: 'done', text: 'All checked' }
  const blocked: Status = { tone: 'check', text: 'Waiting on you — decision in Polaris' }
  if (state) return { reviewing: null, building, blocked, verify: check(state.to_check), done }[state.sitting]
  if (sent) return building
  const fixed = pins.filter(p => p === 'fixed').length
  if (fixed) return check(fixed)
  return pins.length && pins.every(p => p === 'verified') ? done : null
}

/** "End review" is the only send: offer it while something is open and no run holds the site (fixing or blocked). */
export function canEnd(state: SiteState | null, pins: PinState[]): boolean {
  return state ? state.sitting !== 'building' && state.sitting !== 'blocked' && state.open > 0 : pins.includes('queued')
}

export const endNote = (o: EndOutcome): string =>
  o.ok ? '' : o.reason === 'none' ? 'Nothing open to send — add a comment first.' : 'Could not reach Polaris — try again.'
