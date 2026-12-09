<script setup lang="ts">
defineProps<{ mic: string, recording: string, canSave: boolean }>()
const emit = defineEmits<(e: 'mic' | 'widen' | 'narrow' | 'cancel' | 'save') => void>()
const scope = [
  { ev: 'widen', label: '↑ wider', title: 'Pick the parent element' },
  { ev: 'narrow', label: '↓ narrower', title: 'Pick what is under the pointer' },
] as const
</script>

<template>
  <div class="row">
    <button
      :class="['ghost', recording]"
      @click="emit('mic')"
    >
      {{ mic }}
    </button>
    <button
      v-for="s in scope"
      :key="s.ev"
      class="ghost"
      :title="s.title"
      @click="emit(s.ev)"
    >
      {{ s.label }}
    </button>
    <span class="grow" />
    <button
      class="ghost"
      @click="emit('cancel')"
    >
      Esc
    </button>
    <button
      class="go"
      :disabled="!canSave"
      @click="emit('save')"
    >
      Save
    </button>
  </div>
</template>
