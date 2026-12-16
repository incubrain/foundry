// Framed in Polaris: forward this page's console, uncaught errors and the drawer shortcut to the parent window.
// Messages: { type: 'polaris-review:console', level, text, at } and { type: 'polaris-review:drawer' }.
// `capture` (a review token is present): warn/error entries also go to the log watcher's tap, framed or not.
import { clip, formatArg, formatArgs } from './format'
import { parentOrigin, type Framed } from './parent'
import { tap } from './tap'

export const LEVELS = ['log', 'info', 'warn', 'error', 'debug'] as const
export type Level = typeof LEVELS[number]
const FLAG = '__polarisReviewConsole'

type Win = Framed & Pick<Window, 'addEventListener'> & { console: Console, location: { pathname?: string }, [FLAG]?: true }

/** Installs once per window, when framed by a loopback origin or capturing. Returns whether it installed. */
export function installForwarder(win: Win, capture = false): boolean {
  const target = parentOrigin(win)
  if ((!target && !capture) || win[FLAG]) return false
  win[FLAG] = true
  let busy = false // set while formatting/posting, so nothing it triggers is forwarded again

  function guard(run: () => void) {
    if (busy) return
    busy = true
    try {
      run()
    }
    catch { /* never throw into the page */ }
    finally {
      busy = false
    }
  }
  const send = (level: Level, text: () => string) => guard(() => {
    const kept = capture && (level === 'warn' || level === 'error')
    if (!target && !kept) return
    const entry = { level, text: text(), at: Date.now() }
    if (target) win.parent.postMessage({ type: 'polaris-review:console', ...entry }, target)
    if (kept) tap({ level, text: entry.text, at: new Date(entry.at).toISOString(), route: win.location.pathname ?? '/' })
  })

  for (const level of LEVELS) {
    const original = win.console[level]
    win.console[level] = function (this: Console, ...args: unknown[]) {
      original.apply(this, args)
      send(level, () => formatArgs(args))
    }
  }
  win.addEventListener('error', (e: ErrorEvent) => send('error', () => {
    const stack = e.error instanceof Error && e.error.stack ? `\n${e.error.stack}` : ''
    const message = e.message.startsWith('Uncaught') ? e.message : `Uncaught ${e.message}` // Chromium prefixes it
    return clip(`${message} (${e.filename}:${e.lineno}:${e.colno})${stack}`)
  }))
  win.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) =>
    send('error', () => clip(`Unhandled rejection: ${formatArg(e.reason)}`)))
  // Focus sits in the iframe most of the time: Ctrl+` here toggles Polaris's drawer. Space stays the overlay's.
  if (target) {
    win.addEventListener('keydown', (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.metaKey || e.altKey || e.code !== 'Backquote') return
      e.preventDefault()
      guard(() => win.parent.postMessage({ type: 'polaris-review:drawer' }, target))
    }, true)
  }
  return true
}
