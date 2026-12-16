// What an element looks like, as a few short strings an agent can read without opening the page: its opening tag, its box,
// the gaps around it and the computed styles that are not just the default. No markup and no siblings: one section's HTML
// can be 25,000 characters, and the traced source already says where to read it (Polaris ruling, 2026-12-16).

const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s)
const px = (n: number) => Math.round(n)

/** `<a class="v-btn hero-cta" href="/book">` — without Vue's scope ids. */
export function openTag(el: Element): string {
  const attrs = [...el.attributes]
    .filter(a => !a.name.startsWith('data-v-'))
    .map(a => (a.value ? `${a.name}="${cut(a.value, 200)}"` : a.name))
  return cut(`<${[el.tagName.toLowerCase(), ...attrs].join(' ')}>`, 400)
}

/** `1088×192 at 212,1058` — page pixels. */
export function boxOf(el: Element): string {
  const r = el.getBoundingClientRect()
  return `${px(r.width)}×${px(r.height)} at ${px(r.left + scrollX)},${px(r.top + scrollY)}`
}

type Side = 'top' | 'right' | 'bottom' | 'left'
const SIDES: Side[] = ['top', 'right', 'bottom', 'left']

/** Pixels from `r` out to `o` on `side`, or null when `o` is not beside it there. */
function gapTo(side: Side, r: DOMRect, o: DOMRect): number | null {
  const across = side === 'top' || side === 'bottom'
    ? o.left < r.right && o.right > r.left
    : o.top < r.bottom && o.bottom > r.top
  const gap = { top: r.top - o.bottom, right: o.left - r.right, bottom: o.top - r.bottom, left: r.left - o.right }[side]
  return across && gap > -1 ? Math.max(0, gap) : null
}

/** `top 22 · right 503 (edge) · …` — to the nearest sibling on each side, else to the parent's edge. */
export function gapsOf(el: Element): string {
  const parent = el.parentElement
  if (!parent) return ''
  const r = el.getBoundingClientRect()
  const box = parent.getBoundingClientRect()
  const others = [...parent.children].filter(n => n !== el).map(n => n.getBoundingClientRect()).filter(o => o.width && o.height)
  return SIDES.map((side) => {
    const near = others.map(o => gapTo(side, r, o)).filter(g => g !== null)
    if (near.length) return `${side} ${px(Math.min(...near))}`
    const edge = px(side === 'top' || side === 'left' ? r[side] - box[side] : box[side] - r[side])
    return edge ? `${side} ${edge} (edge)` : '' // flush with the parent says nothing
  }).filter(Boolean).join(' · ')
}

/** Each property sent, with the values that say nothing. */
const STYLES: [string, RegExp][] = [
  ['display', /^(block|inline)$/], ['position', /^static$/], ['z-index', /^auto$/], ['flex-direction', /^row$/],
  ['justify-content', /^normal$/], ['align-items', /^normal$/], ['grid-template-columns', /^none$/], ['gap', /^normal(?: normal)?$/],
  ['padding', /^0px$/], ['margin', /^0px$/], ['color', /^$/], ['background-color', /^(transparent|rgba\(0, 0, 0, 0\))$/],
  ['background-image', /^none$/], ['font-size', /^16px$/], ['font-weight', /^(400|normal)$/], ['text-align', /^(start|left)$/],
  ['border-width', /^0px$/], ['border-radius', /^0px$/], ['box-shadow', /^none$/], ['opacity', /^1$/], ['overflow', /^visible$/],
]

/** `display: inline-flex; padding: 9px 28px 7px; …` — only what differs from the plain default. */
export function stylesOf(el: Element): string {
  const cs = getComputedStyle(el)
  const said = STYLES.map(([name, plain]) => [name, cs.getPropertyValue(name).trim(), plain] as const)
    .filter(([, value, plain]) => value && !plain.test(value))
    .map(([name, value]) => `${name}: ${cut(value, 120)}`)
  return cut(said.join('; '), 600)
}

/** The nearest ancestor that lays its content out as a block: two texts in different ones are read apart. */
function blockOf(node: Node, within: Element): Element {
  let at = node.parentElement ?? within
  while (at !== within && at.parentElement && /^(?:inline|contents)$/.test(getComputedStyle(at).display)) at = at.parentElement
  return at
}

/** The words as the page shows them: "Not a Privilege Light the night", where textContent runs the two blocks together. */
export function spacedText(el: Element, max: number): string {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let out = ''
  let last: Element | null = null
  while (walker.nextNode() && out.length < max * 2) {
    const block = blockOf(walker.currentNode, el)
    out += `${last && last !== block ? ' ' : ''}${walker.currentNode.textContent ?? ''}`
    last = block
  }
  return cut(out.replace(/\s+/g, ' ').trim(), max)
}
