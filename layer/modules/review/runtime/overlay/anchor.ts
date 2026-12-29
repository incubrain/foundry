// An element ↔ Polaris `CommentAnchor`: read one off a click, find it again after edits, reorders and HMR.
// Re-find mirrors Polaris `shared/notes/anchor.ts`: every same-tag candidate is scored on words, selector and source;
// a miss is `null` (the pin shows as moved) — never a guess at the wrong element.
import type { Anchor } from './types'
import { boxOf, gapsOf, openTag, spacedText, stylesOf } from './look'
import { chainOf, holdsOf, resolveSource } from './source'

const squash = (s: string | null | undefined, max = 200) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const words = (s: string, max = 400) => new Set(squash(s, max).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean))

/** `el:section[data-section="x"]>div:nth-of-type(2)>h1` — a few hops up, ≤200 chars. */
export function cssPath(el: Element): string {
  const parts: string[] = []
  for (let n: Element | null = el; n && n !== document.body && parts.length < 6; n = n.parentElement) {
    const section = n.getAttribute('data-section')
    if (section) {
      parts.unshift(`[data-section="${CSS.escape(section)}"]`)
      break
    }
    const same = n.parentElement ? [...n.parentElement.children].filter(c => c.tagName === n!.tagName) : [n]
    const tag = n.tagName.toLowerCase()
    parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(n) + 1})` : tag)
  }
  return parts.join('>').slice(-195)
}

export function buildAnchor(el: Element, at?: { x: number, y: number }, root?: string): Anchor {
  const rect = el.getBoundingClientRect()
  const text = squash(el.textContent, 2000) // only for finding it again (`findAnchor` reads 400); `label` is what an agent reads
  const section = el.closest('[data-section]')?.getAttribute('data-section') ?? undefined
  const source = resolveSource(el, root)?.source
  const scope = el.closest('[data-section]') ?? document.body
  // `offset` = which one of its repeats (a v-for) it is: its place among same-tag elements written at the same source.
  const repeats = [...scope.querySelectorAll(el.tagName)].filter(n => !source || resolveSource(n, root)?.source === source)
  return {
    source,
    testid: el.closest('[data-testid]')?.getAttribute('data-testid') ?? undefined,
    section,
    label: spacedText(el, 200) || undefined,
    offset: repeats.indexOf(el),
    mark: `el:${cssPath(el)}`,
    exact: text || undefined,
    x: at && rect.width ? Math.min(1, Math.max(0, (at.x - rect.left) / rect.width)) : undefined,
    y: at && rect.height ? Math.min(1, Math.max(0, (at.y - rect.top) / rect.height)) : undefined,
    frame: `${innerWidth}x${innerHeight}`,
    chain: chainOf(el, root) || undefined,
    holds: holdsOf(el, root) || undefined,
    tag: openTag(el),
    box: boxOf(el),
    gaps: gapsOf(el) || undefined,
    styles: stylesOf(el) || undefined,
  }
}

/** Overlap of two word sets; a word every candidate shares (the "Corp" of a list of companies) counts for less. */
function similarity(a: Set<string>, b: Set<string>, weight: (word: string) => number): number {
  if (!a.size || !b.size) return a.size === b.size ? 1 : 0
  const sum = (ws: Iterable<string>) => [...ws].reduce((n, w) => n + weight(w), 0)
  const both = sum([...a].filter(w => b.has(w)))
  return both / (sum(a) + sum(b) - both)
}

/** The tag the anchor was taken on, from the last step of its path. */
const tagOf = (mark?: string) => mark?.match(/([a-z][a-z0-9-]*)(?::nth-of-type\(\d+\))?$/)?.[1] ?? '*'
const MIN_SCORE = 0.5
/** Words an item among repeats must still share before its place in the list counts (else a deleted item's neighbour inherits the pin). */
const SHARED_SOURCE_MIN_WORDS = 0.25

/** How much of an element must still be there for it to be the one that was changed. */
const KEPT_ON_ITS_PATH = 0.5
const KEPT_ELSEWHERE = 0.6
const TEXT_MAX = 20_000

/**
 * The element after a fix rewrote it, which the strict match below rightly refuses: at its old path while it keeps half its words or is
 * the only one written as it was, else the smallest part of the page that still holds most of its words.
 */
function findChanged(a: Anchor, onPath: Element | null): Element | null {
  const mine = words((a.label ?? '').replace(/\S*…$/, ''))
  const kept = (el: Element) => {
    const now = words(spacedText(el, TEXT_MAX), TEXT_MAX)
    return { share: [...mine].filter(w => now.has(w)).length / (mine.size || 1), of: now.size }
  }
  if (onPath?.localName === tagOf(a.mark)) {
    const alone = !!a.tag && openTag(onPath) === a.tag && [...document.querySelectorAll(onPath.localName)].filter(n => openTag(n) === a.tag).length === 1
    if (alone || (mine.size && kept(onPath).share >= KEPT_ON_ITS_PATH)) return onPath
  }
  if (mine.size < 4) return null // "Book now" is all over a site
  let at: Element = document.body
  for (;;) {
    const next = [...at.children].map(el => ({ el, ...kept(el) })).sort((x, y) => y.share - x.share)[0]
    if (!next || next.share < KEPT_ELSEWHERE) break
    at = next.el
  }
  return at !== document.body && kept(at).of <= 8 * mine.size ? at : null
}

/** `changed`: a fix has landed on it, so a rewritten element counts too. */
export function findAnchor(a: Anchor, root?: string, changed = false): Element | null {
  const path = a.mark?.replace(/^el:/, '')
  let bySelector: Element | null = null
  try {
    bySelector = path ? document.querySelector(path) : null
  }
  catch { /* a stale selector is a miss, not an error */ }
  const scope = (a.section && document.querySelector(`[data-section="${CSS.escape(a.section)}"]`)) || document.body
  const found = [...scope.querySelectorAll(tagOf(a.mark))].map(el => ({ el, words: words(el.textContent ?? '') }))
  const seen = new Map<string, number>()
  for (const c of found) for (const w of c.words) seen.set(w, (seen.get(w) ?? 0) + 1)
  const mine = words(a.exact ?? a.label ?? '')
  const candidates = found.map(({ el, words: ws }) => ({
    el,
    words: similarity(ws, mine, w => 1 / (seen.get(w) ?? 1)),
    sameSource: !!a.source && resolveSource(el, root)?.source === a.source,
  }))
  // Written at the same source, and the same one of its repeats (v-for): a unique source needs no words to back it;
  // a shared one needs a word or two, or a deleted item's neighbour would inherit the pin.
  const sourced = candidates.filter(c => c.sameSource)
  let best: { el: Element, score: number } | null = null
  for (const c of candidates) {
    const placed = c.sameSource && (sourced.length === 1 || (sourced.indexOf(c) === a.offset && c.words >= SHARED_SOURCE_MIN_WORDS))
    const score = 0.5 * c.words + (placed ? 0.3 : 0) + (c.el === bySelector ? 0.2 : 0)
    if (score >= MIN_SCORE && (!best || score > best.score)) best = { el: c.el, score }
  }
  return best?.el ?? (changed ? findChanged(a, bySelector) : null)
}
