<script setup lang="ts">
// Post-type filter: one toggle per label, plus "All". `undefined` = all types.
defineProps<{ types: Record<string, string>, allLabel?: string, label?: string }>()
const type = defineModel<string>()

const buttons = (types: Record<string, string>, all: string) =>
  [[undefined, all] as const, ...Object.entries(types)]
</script>

<template>
  <div
    role="group"
    :aria-label="label || 'Filter posts by type'"
    class="mb-8 flex flex-wrap gap-2.5 border-b border-default pb-7"
  >
    <UButton
      v-for="[tag, name] in buttons(types, allLabel || 'All')"
      :key="tag ?? ''"
      :label="name"
      :aria-pressed="type === tag ? 'true' : 'false'"
      :variant="type === tag ? 'solid' : 'outline'"
      :color="type === tag ? 'primary' : 'neutral'"
      size="lg"
      class="min-h-11 rounded-full px-5"
      @click="type = tag"
    />
  </div>
</template>
