<script setup lang="ts">
// Bottom-right: pick mode, the comment list toggle (opens the slideover), End review.
import EndReview from './EndReview.vue'
import type { ReviewApi } from './api'
import type { SiteState } from './sitting'
import type { Pin } from './useAnchors'

defineProps<{ active: boolean, list: boolean, pins: Pin[], state: SiteState | null, api: ReviewApi }>()
const emit = defineEmits<{ toggle: [], list: [], changed: [], ended: [], logs: [] }>()
</script>

<template>
  <div
    class="pill"
    :class="{ shifted: list }"
  >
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
      :class="{ pressed: list }"
      :aria-pressed="list"
      title="Every comment, editable until you end the review"
      @click="emit('list')"
    >
      {{ pins.length }} {{ pins.length === 1 ? 'comment' : 'comments' }}
    </button>
    <EndReview
      :api="api"
      :state="state"
      :pins="pins"
      @changed="emit('changed')"
      @ended="emit('ended')"
      @logs="emit('logs')"
    />
  </div>
</template>
