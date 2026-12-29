<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import NoteBox from './NoteBox.vue'
import { useCardPos } from './useCardPos'
import { resolveSource } from './source'
import type { ReviewApi } from './api'

const props = defineProps<{ el: Element, api: ReviewApi, busy: boolean, failed?: boolean, root?: string }>()
const emit = defineEmits<{ save: [text: string, voice: boolean], cancel: [] }>()
const text = ref('')
const voice = ref(false)
const pos = useCardPos(toRef(props, 'el'))
const what = computed(() => resolveSource(props.el, props.root)?.source ?? props.el.tagName.toLowerCase())
const save = () => !props.busy && text.value.trim() && emit('save', text.value, voice.value)
</script>

<template>
  <div
    class="card"
    :style="pos"
  >
    <div class="head">
      <span><b>Comment</b> · {{ what }}</span><span class="brand">Polaris review</span>
    </div>
    <NoteBox
      v-model="text"
      v-model:voice="voice"
      :api="api"
      placeholder="What's wrong here? Type, or tap Space to talk."
      @submit="save"
    />
    <div class="row">
      <span class="soft">{{ failed ? 'Could not save. Try again.' : 'Space talks · Enter saves' }}</span>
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
        @click="save"
      >
        Save ↵
      </button>
    </div>
  </div>
</template>
