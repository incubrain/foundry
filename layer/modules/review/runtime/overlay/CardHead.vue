<script setup lang="ts">
defineProps<{ text: string }>()
defineEmits<{ leave: [] }>()
</script>

<template>
  <header class="tour-head">
    <span>{{ text }}</span>
    <button
      class="ghost x"
      aria-label="Leave for now"
      title="Leave for now (Esc)"
      @click="$emit('leave')"
    >
      ✕
    </button>
  </header>
</template>
