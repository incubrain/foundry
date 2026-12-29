<script setup lang="ts">
// The ring around what a stop is about. In document coordinates, so it scrolls with the page; read again every frame, because an
// animation or a late image moves an element with no event to listen for.
import { ref } from 'vue'
import { useRafFn } from '@vueuse/core'
import { ringAt } from './pinAt'

const props = defineProps<{ el: Element }>()
const style = ref(ringAt(props.el))
useRafFn(() => {
  const now = ringAt(props.el)
  if (Object.keys(now).some(k => now[k] !== style.value[k])) style.value = now
})
</script>

<template>
  <div
    class="ring"
    :style="style"
    aria-hidden="true"
  />
</template>
