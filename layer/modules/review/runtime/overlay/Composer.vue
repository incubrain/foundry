<script setup lang="ts">
import { computed, onMounted, ref, toRef } from 'vue'
import ComposerBar from './ComposerBar.vue'
import { useCardPos } from './useCardPos'
import { useRecorder } from './useRecorder'
import type { ReviewApi } from './api'

const props = defineProps<{ el: Element, api: ReviewApi, busy: boolean }>()
const emit = defineEmits<{ save: [text: string, voice: boolean], cancel: [], widen: [], narrow: [] }>()
const text = ref('')
const voice = ref(false)
const box = ref<HTMLTextAreaElement>()
const pos = useCardPos(toRef(props, 'el'))
const { state, toggle } = useRecorder(props.api, (t) => {
  text.value = text.value ? `${text.value} ${t}` : t
  voice.value = true
})
const mic = computed(() => ({ idle: '🎙 Talk', rec: '■ Stop', busy: '… hearing you', denied: 'Mic blocked — type' })[state.value])
const save = () => emit('save', text.value, voice.value)
onMounted(() => box.value?.focus())
</script>

<template>
  <div
    class="card"
    :style="pos"
  >
    <textarea
      ref="box"
      v-model="text"
      rows="3"
      aria-label="Comment"
      placeholder="What's wrong here? Type, or talk."
      @keydown.meta.enter.prevent="save"
    />
    <ComposerBar
      :mic="mic"
      :recording="state"
      :can-save="!busy && !!text.trim()"
      @mic="toggle"
      @widen="emit('widen')"
      @narrow="emit('narrow')"
      @cancel="emit('cancel')"
      @save="save"
    />
  </div>
</template>
