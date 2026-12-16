// Where a card sits: just under the picked element, kept inside the window.
import { computed, type Ref } from 'vue'
import { useElementBounding, useWindowSize } from '@vueuse/core'

export function useCardPos(el: Ref<Element>) {
  const { bottom, left } = useElementBounding(el as Ref<HTMLElement>) // any Element has getBoundingClientRect
  const { width, height } = useWindowSize()
  return computed(() => ({
    left: `${Math.max(8, Math.min(left.value, width.value - 346))}px`,
    top: `${Math.max(8, Math.min(bottom.value + 8, height.value - 190))}px`,
  }))
}
