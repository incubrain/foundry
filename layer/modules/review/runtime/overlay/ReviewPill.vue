<script setup lang="ts">
import { computed, ref } from 'vue'
import EndReview from './EndReview.vue'
import PillList from './PillList.vue'
import type { ReviewApi } from './api'
import type { SiteState } from './sitting'
import type { Pin } from './useAnchors'

const props = defineProps<{ active: boolean, pins: Pin[], state: SiteState | null, api: ReviewApi }>()
const emit = defineEmits<{ toggle: [], open: [id: string], changed: [] }>()
const list = ref(false)
const waiting = computed(() => props.pins.filter(p => p.state === 'queued' || p.state === 'fixed').length)
const count = computed(() => `${props.pins.length} here${waiting.value ? ` · ${waiting.value} open` : ''}`)
const pick = (id: string) => {
  list.value = false
  emit('open', id)
}
</script>

<template>
  <div class="pill">
    <PillList
      v-if="list"
      :pins="pins"
      @pick="pick"
    />
    <button
      class="go"
      :class="{ on: active }"
      title="Alt+Shift+R"
      @click="emit('toggle')"
    >
      {{ active ? 'Picking · Esc' : 'Review' }}
    </button>
    <button
      class="ghost"
      @click="list = !list"
    >
      {{ count }}
    </button>
    <EndReview
      :api="api"
      :state="state"
      :pins="pins"
      @changed="emit('changed')"
    />
  </div>
</template>
