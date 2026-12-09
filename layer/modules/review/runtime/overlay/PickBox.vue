<script setup lang="ts">
import { computed, toRef, type Ref } from 'vue'
import { useElementBounding } from '@vueuse/core'
import { resolveSource } from './source'

const props = defineProps<{ el: Element | null, locked: boolean, root?: string }>()
const { top, left, width, height } = useElementBounding(toRef(props, 'el') as Ref<HTMLElement | null>) // any Element has getBoundingClientRect
const chip = computed(() => {
  if (!props.el) return ''
  const src = resolveSource(props.el, props.root)
  return `${props.el.tagName.toLowerCase()}${src ? ` · ${src.source}` : ''}`
})
</script>

<template>
  <div
    v-if="el"
    class="box"
    :class="{ locked }"
    :style="{ top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px` }"
  >
    <span class="chip">{{ chip }}</span>
  </div>
</template>
