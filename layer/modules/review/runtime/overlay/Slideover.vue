<script setup lang="ts">
// The right-side panel (canvas "This round"): every comment on the site, editable until End review sends them.
import SlideCard from './SlideCard.vue'
import { useSlideover } from './useSlideover'
import type { ReviewApi } from './api'
import type { SiteState } from './sitting'
import type { Pin } from './useAnchors'

const props = defineProps<{ pins: Pin[], api: ReviewApi, state: SiteState | null, focus?: string }>()
const emit = defineEmits<{ close: [], changed: [] }>()
const { open, editable, show } = useSlideover(props)
</script>

<template>
  <aside
    class="slideover"
    aria-label="Review comments"
  >
    <header>
      <div><b>This round</b><small>{{ pins.length }} saved · {{ open }} open</small></div>
      <button
        class="ghost"
        aria-label="Close the list"
        @click="emit('close')"
      >
        ✕
      </button>
    </header>
    <div class="list">
      <SlideCard
        v-for="p in pins"
        :key="p.thread.root.id"
        :data-id="p.thread.root.id"
        :pin="p"
        :api="api"
        :editable="editable(p)"
        :focused="p.thread.root.id === focus"
        @changed="emit('changed')"
        @show="show(p)"
      />
      <p
        v-if="!pins.length"
        class="soft"
      >
        No comments yet. Press Review, click an element, say what's wrong.
      </p>
    </div>
    <footer><b>End review</b> hands every comment to one agent run. There is no send step.</footer>
  </aside>
</template>
