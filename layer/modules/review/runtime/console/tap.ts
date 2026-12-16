// Warn/error entries for the log watcher's batch (overlay/logs.ts). The forwarder taps from the first script;
// the overlay subscribes after the token checks out, so entries are held (the last HOLD) until it drains them.
export interface Entry { level: 'warn' | 'error', text: string, at: string, route: string }

const HOLD = 200
const held: Entry[] = []
let sink: ((entry: Entry) => void) | null = null

export function tap(entry: Entry) {
  if (sink) return sink(entry)
  held.push(entry)
  if (held.length > HOLD) held.shift()
}

/** Hands over what was held, then streams. `null` stops streaming (tests). */
export function drain(next: ((entry: Entry) => void) | null) {
  sink = next
  if (next) held.splice(0).forEach(next)
}
