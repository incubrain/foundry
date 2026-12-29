<script setup lang="ts">
import { ref } from 'vue'
import NoteBox from './NoteBox.vue'
import type { ReviewApi } from './api'

// Edit rewords the comment; more adds a reply to it. Both can be typed or spoken.
const props = defineProps<{ api: ReviewApi, mode: 'edit' | 'more', text: string }>()
const emit = defineEmits<{ save: [text: string, voice: boolean], cancel: [] }>()
const edit = props.mode === 'edit'
const text = ref(edit ? props.text : '')
const voice = ref(false)
const save = () => text.value.trim() && emit('save', text.value, voice.value)
</script>

<template>
  <NoteBox
    v-model="text"
    v-model:voice="voice"
    :api="api"
    :placeholder="edit ? 'Reword it' : 'What else? Type, or tap Space to talk.'"
    @submit="save"
    @keydown.esc.stop="emit('cancel')"
  />
  <div class="row">
    <span class="grow" />
    <button
      class="ghost"
      @click="emit('cancel')"
    >
      Cancel
    </button>
    <button
      class="go"
      :disabled="!text.trim()"
      @click="save"
    >
      {{ edit ? 'Save' : 'Add' }}
    </button>
  </div>
</template>
