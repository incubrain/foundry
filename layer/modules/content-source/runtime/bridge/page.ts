// The bridge's reads of the drawn page. It changes no content: words change in the data.
// The one thing it adds is the yellow mark.
import { collapse } from './blocks'
import { findSpan, sentenceAt } from './text'

const HIGHLIGHT = 'foundry-bridge'
const MARK_CLASS = 'foundry-bridge-mark'

const root = () => document.querySelector<HTMLElement>('[data-cms-preview]')
/** The post's body: the first `.prose` of the preview (the first version's comes later). */
const bodyEl = () => root()?.querySelector<HTMLElement>('.prose') ?? null
/** One element per block, in the order of `blocksOf`. */
export const blockElements = () => Array.from(bodyEl()?.children ?? []) as HTMLElement[]

const blockIndex = (node: Node | null) => blockElements().findIndex(el => !!node && el.contains(node))

function textNodes(el: Node): Text[] {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  return nodes
}

/** The words of `quote` inside a block, or the whole block. */
function rangeIn(el: HTMLElement, quote: string | null): Range {
  const range = document.createRange()
  const nodes = textNodes(el)
  const span = quote ? findSpan(nodes.map(n => n.data), quote) : null
  if (!span) {
    range.selectNodeContents(el)
    return range
  }
  range.setStart(nodes[span.start[0]]!, span.start[1])
  range.setEnd(nodes[span.end[0]]!, span.end[1])
  return range
}

export function clearMark() {
  globalThis.CSS?.highlights?.delete(HIGHLIGHT)
  document.querySelector(`.${MARK_CLASS}`)?.classList.remove(MARK_CLASS)
}

/** Marks the quote (or the block) in yellow; `scroll` brings it into view. */
export function mark(el: HTMLElement, quote: string | null, scroll: boolean) {
  clearMark()
  const range = rangeIn(el, quote)
  if (globalThis.CSS?.highlights && typeof Highlight === 'function') CSS.highlights.set(HIGHLIGHT, new Highlight(range))
  else el.classList.add(MARK_CLASS)
  if (!scroll) return
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const box = quote ? range.getBoundingClientRect() : el.getBoundingClientRect()
  window.scrollTo({ top: window.scrollY + box.top - window.innerHeight * 0.3, behavior: still ? 'instant' : 'smooth' })
}

/** The h2 being read: the last one above the upper third. Null in the opening. */
export function headingInView(): string | null {
  const above = blockElements().filter(el => el.tagName === 'H2' && el.getBoundingClientRect().top <= window.innerHeight / 3)
  const last = above.at(-1)
  return last ? collapse(last.textContent ?? '') : null
}

function caretAt(x: number, y: number): [Node, number] | null {
  const at = document.caretPositionFromPoint?.(x, y)
  if (at) return [at.offsetNode, at.offset]
  const range = document.caretRangeFromPoint?.(x, y) // WebKit before caretPositionFromPoint
  return range ? [range.startContainer, range.startOffset] : null
}

/** The block and sentence under a press, or null outside the body. */
export function pressed(event: MouseEvent): { index: number, quote: string } | null {
  const target = event.target as Element
  const index = blockIndex(target)
  if (index < 0) return null
  const block = blockElements()[index]!
  const leaf = target.closest<HTMLElement>('p, li, h2, h3, h4, figcaption, td, th')
  const within = leaf && block.contains(leaf) ? leaf : block
  const caret = caretAt(event.clientX, event.clientY)
  let offset = 0
  if (caret && within.contains(caret[0])) {
    const before = document.createRange()
    before.selectNodeContents(within)
    before.setEnd(...caret)
    offset = before.toString().length
  }
  const quote = sentenceAt(within.textContent ?? '', offset)
  return quote ? { index, quote } : null
}

/** What is selected, when it lies inside one block of the body. */
export function selected(): { index: number, quote: string } | null {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed) return null
  const index = blockIndex(selection.anchorNode)
  const quote = collapse(selection.toString())
  return index >= 0 && index === blockIndex(selection.focusNode) && quote ? { index, quote } : null
}
