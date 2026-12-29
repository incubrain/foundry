// The card's keys. They are the card's alone while it is open, and never taken while something is being typed.
import { useEventListener } from '@vueuse/core'

export function useKeys(on: () => boolean, keys: Record<string, () => unknown>) {
  useEventListener(window, 'keydown', (e: KeyboardEvent) => {
    const at = e.composedPath()[0]
    const typing = at instanceof HTMLElement && (at.matches('input, textarea, select') || at.isContentEditable)
    if (!on() || typing || e.metaKey || e.ctrlKey || e.altKey) return
    // Enter on a button of ours that has the focus is that button's.
    if (e.key === 'Enter' && at instanceof HTMLButtonElement && at.getRootNode() instanceof ShadowRoot) return
    const run = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key]
    if (!run) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!e.repeat) run()
  }, { capture: true })
}
