// Bringing a stop into view: its element in the middle of what the card leaves free; one taller than that by its top.
const TOP = 88 // most sites keep a fixed header here

/** The first pixel the card covers. */
function free(): number {
  const card = document.getElementById('polaris-review')?.shadowRoot?.querySelector('.tour')?.getBoundingClientRect()
  return card?.height ? card.top : innerHeight
}

export function inView(el: Element): boolean {
  const r = el.getBoundingClientRect()
  return r.height > free() - TOP ? r.top >= 0 && r.top < free() / 2 : r.top >= 0 && r.bottom <= free() - 8
}

export function bring(el: Element, behavior: 'smooth' | 'instant') {
  const { style } = el as HTMLElement
  const was = [style.scrollMarginTop, style.scrollMarginBottom] as const
  const tall = el.getBoundingClientRect().height > free() - TOP
  style.scrollMarginTop = tall ? `${TOP}px` : '0px'
  style.scrollMarginBottom = `${innerHeight - free()}px`
  el.scrollIntoView({ block: tall ? 'start' : 'center', inline: 'nearest', behavior })
  ;[style.scrollMarginTop, style.scrollMarginBottom] = was
}
