// Pure mapping from what Polaris says to what the overlay needs. No DOM, no fetch.

// Where this site's review stands: commenting → an agent is fixing → fixes wait on you → all checked.
// `blocked`: the fix run left only human-gated work; it waits on a decision in the Polaris Inbox.
export type Sitting = 'reviewing' | 'building' | 'blocked' | 'verify' | 'done'
/** `unsent`: the open comments no run holds, which is what finishing hands over. */
export interface SiteState { sitting: Sitting, open: number, to_check: number, unsent: number }
/** `closed`: Polaris is stopping this dev server and has raised itself — the page is done. */
export type EndOutcome = { ok: true, threads: number, closed: boolean } | { ok: false, reason: 'none' | 'failed' }

const SITTINGS: Sitting[] = ['reviewing', 'building', 'blocked', 'verify', 'done']
const count = (n: unknown) => (typeof n === 'number' && n > 0 ? Math.floor(n) : 0)

/** `GET /api/site-review/state` body → state, or null when it is not the shape we know. */
export function parseState(body: { sitting?: unknown, open?: unknown, to_check?: unknown, unsent?: unknown } | null): SiteState | null {
  const sitting = SITTINGS.find(s => s === body?.sitting)
  return sitting ? { sitting, open: count(body?.open), to_check: count(body?.to_check), unsent: count(body?.unsent ?? body?.open) } : null
}

/** `POST /api/site-review/end` reply → outcome. 409 = nothing open to send. */
export function endOutcome(reply: { status: number, body: { ok?: boolean, threads?: unknown, closed?: unknown } | null } | null): EndOutcome {
  if (reply?.body?.ok) return { ok: true, threads: count(reply.body.threads), closed: reply.body.closed === true }
  return { ok: false, reason: reply?.status === 409 ? 'none' : 'failed' }
}

/** What an agent, not the operator, is doing with this site now. */
export const statusOf = (state: SiteState | null): string =>
  state?.sitting === 'building' ? 'An agent is fixing your comments' : state?.sitting === 'blocked' ? 'Waiting for your decision in Polaris' : ''

/** An agent holds what was sent, so its comments can no longer change. */
export const isHeld = (state: SiteState | null): boolean => state?.sitting === 'building' || state?.sitting === 'blocked'
