// Framed in Polaris: forward this page's console, uncaught errors and the drawer shortcut to the parent window.
// Messages: { type: 'polaris-review:console', level, text, at } and { type: 'polaris-review:drawer' }.
import { clip, formatArg, formatArgs } from './format'
import { parentOrigin, type Framed } from './parent'

export const LEVELS = ['log', 'info', 'warn', 'error', 'debug'] as const
export type Level = typeof LEVELS[number]
const FLAG = '__polarisReviewConsole'

type Win = Framed & Pick<Window, 'addEventListener'> & { console: Console, [FLAG]?: true }

/** Installs once per window, and only when framed by a loopback origin. Returns whether it installed. */
export function installForwarder(win: Win): boolean {
  const target = parentOrigin(win)
  if (!target || win[FLAG]) return false
  const origin: string = target
  win[FLAG] = true
  let busy = false // set while formatting/posting, so nothing it triggers is forwarded again

  function post(message: object | (() => object)) {
    if (busy) return
    busy = true
    try {
      win.parent.postMessage(typeof message === 'function' ? message() : message, origin)
    }
    catch { /* never throw into the page */ }
    finally {
      busy = false
    }
  }
  const send = (level: Level, text: () => string) =>
    post(() => ({ type: 'polaris-review:console', level, text: text(), at: Date.now() }))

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
  win.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!e.ctrlKey || e.metaKey || e.altKey || e.code !== 'Backquote') return
    e.preventDefault()
    post({ type: 'polaris-review:drawer' })
  }, true)
  return true
}
