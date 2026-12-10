<script setup lang="ts">
// A text field you can type into or talk into: the mic sits bottom-right inside it, as everywhere in Polaris.
import { onMounted, ref } from 'vue'
import MicButton from './MicButton.vue'
import { useRecorder } from './useRecorder'
import type { ReviewApi } from './api'

const props = defineProps<{ api: ReviewApi, placeholder: string }>()
const emit = defineEmits<{ submit: [] }>()
const text = defineModel<string>({ required: true })
const voice = defineModel<boolean>('voice', { default: false })
const box = ref<HTMLTextAreaElement>()
const { state, clock, toggle } = useRecorder(props.api, (t) => {
  text.value = text.value ? `${text.value} ${t}` : t
  voice.value = true
})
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
      @keydown.enter.exact.prevent="emit('submit')"
    />
    <MicButton
      :state="state"
      :clock="clock"
      @toggle="toggle"
    />
  </div>
</template>
