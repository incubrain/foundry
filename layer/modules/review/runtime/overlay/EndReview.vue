<script setup lang="ts">
import { computed } from 'vue'
import { useEnd } from './useEnd'
import { canEnd, statusOf, type SiteState } from './sitting'
import type { ReviewApi } from './api'
import type { Pin } from './useAnchors'

const props = defineProps<{ api: ReviewApi, state: SiteState | null, pins: Pin[] }>()
const emit = defineEmits<{ changed: [], ended: [], logs: [] }>()
const { busy, label, sent, note, armed, end } = useEnd(props.api, () => emit('changed'), () => emit('ended'), () => emit('logs'))
const states = computed(() => props.pins.map(p => p.state))
const status = computed(() => statusOf(props.state, sent.value, states.value))
const reload = () => location.reload()
</script>

<template>
  <span
    v-if="note || armed"
    class="note"
  >{{ note || armed }}</span>
  <span
    v-if="status"
    class="status"
    :class="status.tone"
  >{{ status.text }}</span>
  <button
    v-if="status?.tone === 'check'"
    class="ghost"
    title="A fix can take a few seconds to reach the page"
    @click="reload"
  >
    Reload
  </button>
  <button
    v-if="canEnd(state, states)"
    class="end"
    :disabled="busy"
    @click="end"
  >
    {{ label }}
  </button>
</template>
