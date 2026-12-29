<script setup lang="ts">
import { ref } from 'vue'
import NoteBox from './NoteBox.vue'
import type { ReviewApi } from './api'

const props = defineProps<{ api: ReviewApi, busy: boolean, failed: boolean }>()
const emit = defineEmits<{ send: [text: string, voice: boolean], cancel: [] }>()
const text = ref('')
const voice = ref(false)
const send = () => !props.busy && text.value.trim() && emit('send', text.value.trim(), voice.value)
</script>

<template>
  <NoteBox
    v-model="text"
    v-model:voice="voice"
    :api="api"
    placeholder="What should change?"
    @submit="send"
    @keydown.esc.stop="emit('cancel')"
  />
  <div class="row">
    <span
      v-if="failed"
      class="soft warn"
    >Could not save. Try again.</span>
    <span class="grow" />
    <button
      class="ghost"
      @click="emit('cancel')"
    >
      Cancel
    </button>
    <button
      class="go"
      :disabled="busy || !text.trim()"
      @click="send"
    >
      Send
    </button>
  </div>
</template>
