<script setup lang="ts">
import type { Pin } from './useAnchors'

defineProps<{ pins: Pin[] }>()
defineEmits<{ pick: [id: string] }>()
</script>

<template>
  <ul>
    <li
      v-for="p in pins"
      :key="p.thread.root.id"
    >
      <button
        class="item"
        @click="$emit('pick', p.thread.root.id)"
      >
        <i
          class="dot"
          :class="p.state"
        />{{ p.n }} · {{ p.thread.root.text.slice(0, 60) }}
      </button>
    </li>
    <li
      v-if="!pins.length"
      class="soft"
    >
      No comments on this page yet.
    </li>
  </ul>
</template>
