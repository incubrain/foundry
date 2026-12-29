// Room below the page's end while the card is open, so what stands at the very bottom can scroll clear of it. A generated box on
// <html>: no element is added, so no path an anchor holds changes.
import { computed, type Ref } from 'vue'
import { useElementSize, useStyleTag } from '@vueuse/core'

export function useRoom(card: Ref<HTMLElement | undefined>) {
  const { height } = useElementSize(card, undefined, { box: 'border-box' })
  useStyleTag(computed(() => (height.value ? `html::after { content: ''; display: block; height: ${Math.round(height.value) + 40}px; }` : '')))
}
