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
