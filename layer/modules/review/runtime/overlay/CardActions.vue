<script setup lang="ts">
import type { useCardActions } from './useCardActions'

defineProps<{ act: ReturnType<typeof useCardActions> }>()
</script>

<template>
  <div class="row">
    <button
      class="ghost"
      @click="act.setMode('edit')"
    >
      Edit
    </button>
    <button
      class="ghost"
      @click="act.setMode('context')"
    >
      Add context
    </button>
    <span
      v-if="act.failed.value"
      class="soft warn"
    >Could not save — try again.</span>
    <span class="grow" />
    <button
      class="ghost danger"
      @click="act.remove"
    >
      {{ act.armed.value ? 'Delete it?' : 'Delete' }}
    </button>
  </div>
</template>
