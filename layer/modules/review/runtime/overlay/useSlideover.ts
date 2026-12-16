// The slideover's small rules: what is still open, what is still yours to change, and keeping the focused card in view.
import { computed, nextTick, watch } from 'vue'
import type { SiteState } from './sitting'
import type { Pin } from './useAnchors'

export function useSlideover(props: { pins: Pin[], state: SiteState | null, focus?: string }) {
  const open = computed(() => props.pins.filter(p => p.state !== 'verified').length)
  /** Yours until End review hands it to a run; Polaris answers 409 after that anyway. */
  const editable = (p: Pin) => props.state?.sitting !== 'building' && (p.state === 'queued' || p.state === 'moved')
  const show = (p: Pin) => p.el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  watch(() => props.focus, async (id) => {
    await nextTick()
    document.getElementById('polaris-review')?.shadowRoot?.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' })
  }, { immediate: true })
  return { open, editable, show }
}
