<script setup lang="ts">
import { computed } from 'vue'
import CardFoot from './CardFoot.vue'
import { useCardActions } from './useCardActions'
import { fromLogs, routeOf, whereOf } from './types'
import type { ReviewApi } from './api'
import type { Pin } from './useAnchors'

const props = defineProps<{ pin: Pin, api: ReviewApi, editable: boolean, focused: boolean }>()
const emit = defineEmits<{ changed: [], show: [] }>()
const root = computed(() => props.pin.thread.root)
const act = useCardActions(props.api, () => root.value.id, () => emit('changed'))
</script>

<template>
  <article
    class="slide-card"
    :class="[pin.state, { focused, logs: fromLogs(root) }]"
  >
    <button
      class="where"
      :title="pin.here ? 'Show it on the page' : `On ${routeOf(root.ref)}`"
      @click="emit('show')"
    >
      <b :class="['num', pin.state]">{{ pin.n }}</b><code>{{ whereOf(root) }}</code>
      <span
        v-if="fromLogs(root)"
        class="chip"
      >from logs</span>
    </button>
    <p>{{ root.text }}</p>
    <p
      v-for="r in pin.thread.replies"
      :key="r.id"
      class="reply"
    >
      {{ r.text }}
    </p>
    <small v-if="root.anchor?.source">{{ root.anchor.source }}</small>
    <CardFoot
      :pin="pin"
      :api="api"
      :editable="editable"
      :act="act"
      @changed="emit('changed')"
    />
  </article>
</template>
