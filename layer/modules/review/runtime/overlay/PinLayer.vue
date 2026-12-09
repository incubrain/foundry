<script setup lang="ts">
import { computed } from 'vue'
import ThreadCard from './ThreadCard.vue'
import type { ReviewApi } from './api'
import type { Pin } from './useAnchors'

const props = defineProps<{ pins: Pin[], api: ReviewApi }>()
defineEmits<{ changed: [] }>()
/** The thread whose card is open — set by a pin here or a row in the pill list. */
const open = defineModel<string>()
const shown = computed(() => props.pins.filter(p => p.el && p.state !== 'verified'))
const current = computed(() => props.pins.find(p => p.thread.root.id === open.value))
const at = (p: Pin) => ({ left: `${Math.max(4, p.x - 10)}px`, top: `${Math.max(4, p.y - 10)}px` })
</script>

<template>
  <button
    v-for="p in shown"
    :key="p.thread.root.id"
    class="pin"
    :class="p.state"
    :style="at(p)"
    @click="open = p.thread.root.id"
  >
    {{ p.n }}
  </button>
  <ThreadCard
    v-if="current"
    :pin="current"
    :api="api"
    @changed="$emit('changed')"
    @close="open = undefined"
  />
</template>
