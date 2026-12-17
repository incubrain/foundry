import type { Ref } from 'vue'

/**
 * Fits the sketch's words to their boxes. Each `[data-fit="max,min,tall"]` line inside
 * `root` takes the largest size that fits: whole words first, broken words only as a
 * last resort. `data-fit-s` is used instead when its `.sk` is under 560 px wide, and a
 * `tall` of 0 means whatever height is left under the line above it. The server sends
 * the CSS sizes; this runs once the page has fonts and a width.
 */
export function useFitText(root: Ref<HTMLElement | null>) {
  function fitOne(el: HTMLElement) {
    // a picture the phone frame isn't showing has no size yet: it is fitted when shown
    const parent = el.parentElement
    if (!el.offsetParent || !parent?.clientHeight) return
    const box = el.closest<HTMLElement>('.sk')
    const small = box && box.clientWidth < 560 && el.dataset.fitS
    const [max = 0, min = 0, given = 0] = (small || el.dataset.fit || '').split(',').map(Number)
    let tall = given
    if (tall && !box) tall = Math.min(tall, parent.clientHeight * 0.4)
    if (!tall) tall = Math.max(30, parent.clientHeight - 64 - ((el.previousElementSibling as HTMLElement | null)?.offsetHeight ?? 0))
    const fits = (px: number) => {
      el.style.fontSize = `${px}px`
      return el.scrollWidth <= el.clientWidth + 1 && el.offsetHeight <= tall
    }
    el.style.overflowWrap = 'normal'
    if (!fits(min)) el.style.overflowWrap = 'anywhere'
    if (fits(max)) return
    let lo = min
    let hi = max
    while (hi - lo > 0.75) {
      const mid = (lo + hi) / 2
      if (fits(mid)) lo = mid
      else hi = mid
    }
    fits(lo)
  }

  const fit = () => root.value?.querySelectorAll<HTMLElement>('[data-fit]').forEach(fitOne)

  onMounted(() => {
    fit()
    document.fonts?.ready.then(fit)
  })
  useEventListener(() => (import.meta.client ? document.fonts : undefined), 'loadingdone', fit)
  useResizeObserver(root, fit)

  return { fit }
}
