<script setup lang="ts">
// Polaris's record control (CaptureDock): a round lucide mic; recording widens it to a breathing dot and a clock.
import type { RecState } from './useRecorder'

defineProps<{ state: RecState, clock: string }>()
defineEmits<{ toggle: [] }>()
const label = { idle: 'Talk', rec: 'Stop and transcribe', busy: 'Transcribing…', denied: 'Microphone blocked — type instead' }
</script>

<template>
  <button
    type="button"
    class="mic"
    :class="state"
    :disabled="state === 'busy' || state === 'denied'"
    :aria-label="label[state]"
    :title="label[state]"
    @click="$emit('toggle')"
  >
    <template v-if="state === 'rec' || state === 'busy'">
      <span class="dot" />{{ state === 'busy' ? '…' : clock }}
    </template>
    <svg
      v-else
      viewBox="0 0 24 24"
      aria-hidden="true"
    ><path d="M12 19v3" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><rect
      x="9"
      y="2"
      width="6"
      height="13"
      rx="3"
    /></svg>
  </button>
</template>
