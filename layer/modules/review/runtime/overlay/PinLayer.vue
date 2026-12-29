<script setup lang="ts">
// This route's pins, but the one the ring is around, and none during the walk: it shows one thing at a time. Absolutely positioned in document coordinates (pinAt.ts), so they
// scroll exactly with the page and are simply off-screen when their element is.
import { computed } from 'vue'
import type { Pin } from './useAnchors'
import type { Tour } from './useTour'

const props = defineProps<{ pins: Pin[], tour: Tour }>()
const stop = computed(() => (props.tour.open ? props.tour.mine.stop : null))
const shown = computed(() => props.tour.open === 'walk'
  ? []
  : props.pins.flatMap((pin) => {
      const { id } = pin.thread.root
      const at = (pin.state === 'fixed' ? props.tour.walk.stops : props.tour.mine.list).findIndex(s => s.id === id)
      return pin.here && pin.el && at >= 0 && stop.value?.id !== id ? [{ ...pin, id, n: at + 1 }] : []
    }))
</script>

<template>
  <button
    v-for="p in shown"
    :key="p.id"
    class="pin"
    :class="p.state"
    :style="p.style"
    :aria-label="p.state === 'fixed' ? `Fix ${p.n}` : `Comment ${p.n}`"
    @click="tour.show(p.id)"
  >
    {{ p.n }}
  </button>
</template>
