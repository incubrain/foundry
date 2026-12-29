// Where a change can be seen: from its files to the pages that show them, and to the elements they draw. The other way round
// from source.ts, over the same traced `file:line`.
import { resolveSource } from './source'
import { routeOf, type Change } from './types'
import type { Stop } from './stops'

const unique = (xs: string[]) => [...new Set(xs)]
export const samePage = (a: string, b: string): boolean => (a.replace(/\/+$/, '') || '/') === (b.replace(/\/+$/, '') || '/')

/** `app/pages/book/confirm.vue`, `content/pages/about.md` → its route; null for any other file, or one route for many pages (`[slug]`). */
export function pageOf(file: string): string | null {
  const path = file.match(/(?:^|\/)pages\/(.+)\.vue$/)?.[1] ?? file.match(/^content\/(?:pages\/)?(.+)\.md$/)?.[1]
  if (!path || /\[|(?:^|\/)[._]/.test(path)) return null
  const steps = path.split('/').map(s => s.replace(/^\d+\./, '')).filter(s => s !== 'index' && !/^\(.*\)$/.test(s))
  return `/${steps.join('/')}`
}

/** The pages to look for a stop on, best first; none when nothing it touched is drawn on a page. */
export function pagesOf(stop: Stop, here: string): string[] {
  if (stop.thread) return stop.thread.root.anchor ? [routeOf(stop.thread.root.ref)] : []
  const { files } = stop.change
  const own = unique(files.map(pageOf).filter(p => p !== null))
  if (own.length) return [...own.filter(p => samePage(p, here)), ...own.filter(p => !samePage(p, here))].slice(0, 3)
  return files.some(f => /\.(?:vue|md)$/.test(f)) ? unique([here, '/']) : []
}

interface Drawn { el: Element, file: string, line: number }

/** Every element with a box that one of these files wrote itself. */
function drawnBy(files: string[], root?: string): Drawn[] {
  const out: Drawn[] = []
  for (const el of document.body.querySelectorAll('*')) {
    const at = resolveSource(el, root)
    if (!at || at.hops) continue
    const [, file = '', line] = at.source.match(/^(.*?)(?::(\d+))?$/) ?? []
    if (!files.includes(file)) continue
    const box = el.getBoundingClientRect()
    if (box.width && box.height) out.push({ el, file, line: Number(line ?? 0) })
  }
  return out
}

/** The elements written on the changed lines; where none starts there, the nearest one above, whose words or attributes changed. */
function onLines(drawn: Drawn[], ranges: [number, number][]): Element[] {
  const lines = unique(drawn.map(d => String(d.line))).map(Number).filter(Boolean)
  const hit = new Set(ranges.flatMap(([from, to]) => {
    const inside = lines.filter(l => l >= from && l <= to)
    return inside.length ? inside : [Math.max(0, ...lines.filter(l => l < from))]
  }))
  return drawn.filter(d => d.line && hit.has(d.line)).map(d => d.el)
}

/** Most of a page is not a place on it. */
const isPage = (el: Element) => el.getBoundingClientRect().height > Math.max(innerHeight, document.body.scrollHeight * 0.6)

/** One element for several: what holds them all when that still fits the window, else the first. */
function oneOf(drawn: Element[]): Element | null {
  const els = drawn.filter(el => !isPage(el))
  const all = new Set(els)
  const top = els.filter((el) => {
    for (let up = el.parentElement; up; up = up.parentElement) if (all.has(up)) return false
    return true
  })
  if (top.length < 2) return top[0] ?? null
  let shared = top[0]!.parentElement
  while (shared && !top.every(el => shared!.contains(el))) shared = shared.parentElement
  return shared && shared !== document.body && shared.getBoundingClientRect().height <= innerHeight * 0.7 ? shared : top[0]!
}

const ownsPage = (file: string) => pageOf(file) !== null || /(?:^|\/)(?:pages|layouts)\/|app\.vue$/.test(file)

/** The element a change is seen at on this page: the lines it wrote on the page itself, then in a component, else the component it touched. */
export function findChange(change: Change, root?: string): Element | null {
  const drawn = drawnBy(change.files, root)
  const written = Object.entries(change.lines ?? {}).map(([file, ranges]) => ({ page: ownsPage(file), els: onLines(drawn.filter(d => d.file === file), ranges) }))
  const from = (page: boolean) => oneOf(written.filter(w => w.page === page).flatMap(w => w.els))
  return from(true) ?? from(false) ?? oneOf(drawn.filter(d => !ownsPage(d.file)).map(d => d.el))
}
