<script setup lang="ts">
// Type or talk; the mic sits bottom-right inside the field, as in Polaris. Tap Space (never hold) to start and stop while
// nothing is typed yet — after that Space is a space. Words appear dim as you speak.
import { onMounted, ref } from 'vue'
import MicButton from './MicButton.vue'
import { useRecorder } from './useRecorder'
import type { ReviewApi } from './api'

const props = defineProps<{ api: ReviewApi, placeholder: string }>()
const emit = defineEmits<{ submit: [] }>()
const text = defineModel<string>({ required: true })
const voice = defineModel<boolean>('voice', { default: false })
const box = ref<HTMLTextAreaElement>()
const { state, clock, interim, toggle } = useRecorder(props.api, (t) => {
  text.value = text.value ? `${text.value} ${t}` : t
  voice.value = true
})
function space(e: KeyboardEvent) {
  if (state.value === 'idle' && text.value.trim()) return
  e.preventDefault()
  if (!e.repeat) toggle()
}
onMounted(() => box.value?.focus())
</script>

<template>
  <div class="note-box">
    <textarea
      ref="box"
      v-model="text"
      rows="3"
      :aria-label="placeholder"
      :placeholder="placeholder"
      @keydown.space="space"
      @keydown.enter.exact.prevent="emit('submit')"
    />
    <p
      v-if="state === 'rec' || state === 'busy'"
      class="live"
      aria-live="polite"
    >
      {{ interim || (state === 'rec' ? 'Listening…' : 'Transcribing…') }}
    </p>
    <MicButton
      :state="state"
      :clock="clock"
      @toggle="toggle"
    />
  </div>
</template>
