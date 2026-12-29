// Where a pin sits: its element's top-left, with no scroll listener. In document coordinates (absolute in the
// initial containing block), so the browser scrolls it with the page in the same frame, and it is simply off-screen
// when its element is. An element inside a fixed ancestor (a fixed header) gets a fixed pin in viewport coordinates.
// (CSS anchor positioning was tried: an `anchor-name` on the page does not resolve from the overlay's shadow root.)
const inFixed = (el: Element) => {
  for (let n: Element | null = el; n && n !== document.body; n = n.parentElement)
    if (getComputedStyle(n).position === 'fixed') return true
  return false
}

export function pinAt(el: Element): Record<string, string> {
  const r = el.getBoundingClientRect()
  const fixed = inFixed(el)
  const at = (v: number, scroll: number) => `${Math.max(0, v + (fixed ? 0 : scroll) - 10)}px`
  return { position: fixed ? 'fixed' : 'absolute', left: at(r.left, scrollX), top: at(r.top, scrollY) }
}

const GAP = 6
/** The ring around an element: its box and a little air, kept inside the page so it never makes the page scroll sideways. */
export function ringAt(el: Element): Record<string, string> {
  const r = el.getBoundingClientRect()
  const fixed = inFixed(el)
  const [x, y] = fixed ? [0, 0] : [scrollX, scrollY]
  const left = Math.max(2, r.left + x - GAP)
  const top = Math.max(2, r.top + y - GAP)
  const right = Math.min(document.documentElement.clientWidth + x - 2, r.right + x + GAP)
  const bottom = Math.min(Math.max(r.bottom, document.body.getBoundingClientRect().bottom) + y, r.bottom + y + GAP)
  return { position: fixed ? 'fixed' : 'absolute', left: `${left}px`, top: `${top}px`, width: `${Math.max(0, right - left)}px`, height: `${Math.max(0, bottom - top)}px` }
}
