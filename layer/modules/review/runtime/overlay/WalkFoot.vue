<script setup lang="ts">
import type { Tour } from './useTour'

defineProps<{ walk: Tour['walk'] }>()
defineEmits<{ iterate: [] }>()
</script>

<template>
  <div class="row">
    <button
      class="ghost"
      :disabled="!walk.index"
      @click="walk.back"
    >
      Back
    </button>
    <span class="grow" />
    <span
      v-if="walk.failed"
      class="soft warn"
    >Could not save. Try again.</span>
    <button
      :disabled="walk.busy"
      @click="$emit('iterate')"
    >
      Iterate
    </button>
    <button
      class="go"
      :disabled="walk.busy"
      @click="walk.right"
    >
      Looks right
    </button>
  </div>
</template>
