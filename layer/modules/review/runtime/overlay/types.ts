/** What the gate hands the overlay. `nuxtApp` is only used for `page:finish` (SPA route changes). */
export interface ReviewCtx {
  token: string
  origin: string
  /** Nuxt dev root, so a traced file reads as a repo-relative path. Absent in a forced build. */
  root?: string
  nuxtApp: { hook: (name: string, fn: () => void) => unknown }
}

/** Polaris `CommentAnchor`'s existing keys only — the store drops anything else. */
export interface Anchor {
  source?: string
  testid?: string
  label?: string
  section?: string
  offset?: number
  mark?: string
  x?: number
  y?: number
  exact?: string
  prefix?: string
  suffix?: string
  frame?: string
  /** What an agent is told about the element (source.ts, look.ts). */
  chain?: string
  holds?: string
  tag?: string
  box?: string
  gaps?: string
  styles?: string
}

export interface Row {
  id: string
  parent: string | null
  ref: string
  text: string
  status: 'open' | 'answered' | 'resolved' | 'removed'
  anchor: Anchor | null
  done_in?: string
  at: string
  /** `logs:…` = a log watcher finding (author `agent:site-review-logs`, no anchor). */
  note?: string
  author?: { role: string, id: string }
}

export interface Thread { root: Row, replies: Row[] }

/** Polaris wrote it from the site's logs, not the operator from a click. */
export const fromLogs = (row: Row): boolean => !!row.note?.startsWith('logs:')

/** queued → fixed (an agent says so, waiting on you) → verified; `moved` = the element can't be found any more. */
export type PinState = 'queued' | 'fixed' | 'verified' | 'moved'

/** `site:<siteId>/<path>` → `/<path>` (Polaris `siteRef`). */
export const routeOf = (ref: string): string => `/${ref.slice(ref.indexOf('/') + 1)}`

/** What a comment is about, for a list row: `hero › Primary CTA`, else its route. */
export const whereOf = (row: Row): string => [row.anchor?.section, row.anchor?.label].filter(Boolean).join(' › ') || routeOf(row.ref)
