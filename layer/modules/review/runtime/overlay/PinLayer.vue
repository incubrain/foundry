<script setup lang="ts">
// This route's pins. Absolutely positioned in document coordinates (pinAt.ts), so they
// scroll exactly with the page and are simply off-screen when their element is.
import { computed } from 'vue'
import type { Pin } from './useAnchors'

const props = defineProps<{ pins: Pin[] }>()
defineEmits<{ open: [id: string] }>()
const shown = computed(() => props.pins.filter(p => p.el && p.state !== 'verified'))
</script>

<template>
  <button
    v-for="p in shown"
    :key="p.thread.root.id"
    class="pin"
    :class="p.state"
    :style="p.style"
    :aria-label="`Comment ${p.n}`"
    @click="$emit('open', p.thread.root.id)"
  >
    {{ p.n }}
  </button>
</template>
