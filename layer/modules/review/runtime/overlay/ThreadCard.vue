<script setup lang="ts">
import VerifyBar from './VerifyBar.vue'
import type { ReviewApi } from './api'
import type { Pin } from './useAnchors'

defineProps<{ pin: Pin, api: ReviewApi }>()
const emit = defineEmits<{ changed: [], close: [] }>()
const label = { queued: 'Waiting for an agent', fixed: 'Fixed — check the page', verified: 'Verified', moved: 'Element moved' }
const done = () => {
  emit('changed')
  emit('close')
}
</script>

<template>
  <div class="card thread">
    <div class="row">
      <b :class="pin.state">{{ label[pin.state] }}</b>
      <span class="grow" />
      <button
        class="ghost"
        aria-label="Close"
        @click="emit('close')"
      >
        ✕
      </button>
    </div>
    <p>{{ pin.thread.root.text }}</p>
    <p
      v-for="r in pin.thread.replies"
      :key="r.id"
      class="reply"
    >
      {{ r.text }}
    </p>
    <VerifyBar
      v-if="pin.state === 'fixed'"
      :id="pin.thread.root.id"
      :api="api"
      @done="done"
    />
  </div>
</template>
