<script setup lang="ts">
// Bottom right: leave a comment, go on with the walk, your comments, finish. Out of the card's way while it is open.
import { computed } from 'vue'
import type { Tour } from './useTour'

const props = defineProps<{ active: boolean, tour: Tour }>()
defineEmits<{ toggle: [] }>()
const said = computed(() => (props.tour.open !== 'walk' && props.tour.finish.note) || props.tour.status)
</script>

<template>
  <div
    class="pill"
    :class="{ aside: tour.open }"
  >
    <span
      v-if="said"
      class="status"
      role="status"
    >{{ said }}</span>
    <button
      :class="active ? 'go on' : 'go'"
      title="Alt+Shift+R"
      @click="$emit('toggle')"
    >
      {{ active ? 'Stop commenting' : 'Comment' }}
    </button>
    <button
      v-if="tour.walk.left.length && tour.open !== 'walk'"
      @click="tour.show(tour.walk.left[0]!.id)"
    >
      {{ tour.walk.left.length }} to check
    </button>
    <button
      v-if="tour.mine.list.length && tour.open !== 'mine'"
      class="ghost"
      @click="tour.show(tour.mine.list[0]!.id)"
    >
      {{ tour.mine.list.length }} {{ tour.mine.list.length === 1 ? 'comment' : 'comments' }}
    </button>
    <button
      v-if="!tour.walk.left.length && tour.open !== 'walk'"
      class="end"
      :disabled="tour.finish.busy"
      @click="tour.finish.finish"
    >
      {{ tour.finish.label }}
    </button>
  </div>
</template>
