// A fix that lands while the page is open normally arrives by itself (Vite's hot update). One that did not is stale here, and the
// walk loads the page once more before it shows that stop (usePlace).
import { watch, type Ref } from 'vue'
import { isFixed } from './stops'
import type { Thread } from './types'

export function useFresh(threads: Ref<Thread[]>): Set<string> {
  const stale = new Set<string>()
  let seen: Set<string> | null = null
  let updated = false
  import.meta.hot?.on('vite:afterUpdate', () => {
    updated = true
  })
  watch(threads, (all) => {
    const fixes = all.filter(isFixed)
    const landed = fixes.filter(t => seen && !seen.has(t.root.done_in!))
    seen = new Set([...(seen ?? []), ...fixes.map(t => t.root.done_in!)])
    if (!landed.length) return
    if (!updated) landed.forEach(t => stale.add(t.root.id))
    updated = false
  })
  return stale
}
