import type { Ref } from 'vue'

type Field = '' | 'name' | 'line'

/**
 * While a try-it field is in use, `focus` names it (the sketch marks its words). On a
 * phone the sketch also shrinks and stays pinned above the field, over the keyboard,
 * so every letter typed shows in the picture: `top` keeps it below the visual viewport's
 * top edge. `box` is the try-it, `frame` the pinned sketch.
 */
export function useTypingPin(box: Ref<HTMLElement | null>, frame: Ref<HTMLElement | null>) {
  const focus = ref<Field>('')
  const offset = ref(0)
  const phone = useMediaQuery('(max-width: 699px)')
  const viewport = import.meta.client ? window.visualViewport : null

  useEventListener(viewport, ['resize', 'scroll'], () => (offset.value = Math.max(0, Math.round(viewport?.offsetTop ?? 0))))

  // the field goes just under the sketch, which stays pinned at the top
  const settle = useTimeoutFn(() => {
    const field = box.value?.querySelector(focus.value === 'name' ? '.f-n' : '.f-l')
    if (!field || !box.value || !frame.value) return
    const start = box.value.getBoundingClientRect().top + window.scrollY
    const want = field.getBoundingClientRect().top + window.scrollY - frame.value.offsetHeight - 6
    window.scrollTo(0, Math.max(start, want))
  }, 260, { immediate: false })
  const leave = useTimeoutFn(() => (focus.value = ''), 220, { immediate: false })

  function onFocus(field: Exclude<Field, ''>) {
    leave.stop()
    focus.value = field
    if (phone.value) settle.start()
  }

  return {
    focus,
    top: computed(() => (focus.value ? offset.value : 0)),
    onFocus,
    onBlur: () => leave.start(),
  }
}
