// Pick mode: hover outlines the element under the pointer, a click picks it (the page never sees that click).
// Listeners sit on `window` in the capture phase so the host's own handlers cannot run first.
import { ref, shallowRef } from 'vue'
import { useEventListener } from '@vueuse/core'

const SWALLOWED = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu'] as const

export function usePicker(host: HTMLElement) {
  const active = ref(false)
  const hovered = shallowRef<Element | null>(null)
  const picked = shallowRef<Element | null>(null)
  const at = ref<{ x: number, y: number }>()
  const ours = (e: Event) => e.composedPath().includes(host)

  useEventListener(window, 'pointermove', (e: PointerEvent) => {
    if (!active.value || picked.value || ours(e)) return
    hovered.value = (e.target as Element) ?? null
  }, { capture: true })

  for (const type of SWALLOWED) {
    useEventListener(window, type, (e: MouseEvent) => {
      if (!active.value || ours(e)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (type === 'click' && !picked.value && e.target instanceof Element) {
        picked.value = e.target
        at.value = { x: e.clientX, y: e.clientY }
      }
    }, { capture: true })
  }

  const clear = () => {
    picked.value = null
    hovered.value = null
  }
  const widen = () => {
    const up = picked.value?.parentElement
    if (up && up !== document.body) picked.value = up
  }
  const narrow = () => {
    const el = picked.value, p = at.value
    if (!el || !p) return
    const stack = document.elementsFromPoint(p.x, p.y).filter(n => n !== host)
    const down = stack[stack.indexOf(el) - 1]
    if (down) picked.value = down
  }
  useEventListener(window, 'keydown', (e: KeyboardEvent) => {
    if (e.code === 'KeyR' && e.altKey && e.shiftKey) {
      active.value = !active.value
      clear()
    }
    else if (e.key === 'Escape' && active.value) {
      if (picked.value) clear()
      else active.value = false
    }
  }, { capture: true })

  return { active, hovered, picked, at, clear, widen, narrow }
}
