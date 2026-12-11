// Slow requests (over 2 s) become a `[slow-request] <name> <ms>ms` console warn: the forwarder shows it in Polaris's
// drawer and the log batch picks it up. Polaris's own calls are skipped (a log read alone takes ~2 min).
export const SLOW_MS = 2000

export function slowText(entry: { name: string, duration: number }, polaris: string, here = location.origin): string | null {
  if (entry.duration <= SLOW_MS || entry.name.startsWith(polaris)) return null
  const name = entry.name.startsWith(here) ? entry.name.slice(here.length) || '/' : entry.name
  return `[slow-request] ${name} ${Math.round(entry.duration)}ms`
}

export function watchSlow(polaris: string) {
  if (typeof PerformanceObserver === 'undefined') return
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const text = slowText(entry, polaris)
      if (text) console.warn(text)
    }
  })
  for (const type of ['resource', 'navigation']) {
    try {
      observer.observe({ type, buffered: true })
    }
    catch { /* entry type not supported here */ }
  }
}
