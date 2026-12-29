<script setup lang="ts">
// The one card, at the bottom of the page: a stop of the walk, its end, or one of your own comments.
import { nextTick, onMounted, ref, watch } from 'vue'
import LastCard from './LastCard.vue'
import MineCard from './MineCard.vue'
import WalkCard from './WalkCard.vue'
import { useRoom } from './useRoom'
import type { ReviewApi } from './api'
import type { Tour } from './useTour'

const props = defineProps<{ tour: Tour, api: ReviewApi, on: boolean }>()
defineEmits<{ changed: [] }>()
const card = ref<HTMLElement>()
useRoom(card)
// The keys work at once, and after a button that is gone: the frame needs the focus somewhere inside it.
const focus = () => nextTick(() => {
  const inside = (card.value?.getRootNode() as ShadowRoot | undefined)?.activeElement
  if (props.on && !(inside && card.value!.contains(inside))) card.value?.focus({ preventScroll: true })
})
onMounted(focus)
watch(() => [props.tour.open, props.tour.walk.stop?.id, props.on], focus)
</script>

<template>
  <section
    ref="card"
    class="tour"
    aria-label="Review"
    tabindex="-1"
  >
    <MineCard
      v-if="tour.open === 'mine'"
      v-bind="{ tour, api, on }"
      @changed="$emit('changed')"
    />
    <WalkCard
      v-else-if="tour.walk.stop"
      v-bind="{ tour, api, on }"
    />
    <LastCard
      v-else
      v-bind="{ tour, on }"
    />
  </section>
</template>
