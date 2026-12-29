<script setup lang="ts">
import Ended from './Ended.vue'
import PickLayer from './PickLayer.vue'
import PinLayer from './PinLayer.vue'
import ReviewPill from './ReviewPill.vue'
import Ring from './Ring.vue'
import TourCard from './TourCard.vue'
import { useReview } from './useReview'
import { useTour } from './useTour'
import type { ReviewCtx } from './types'

const props = defineProps<{ ctx: ReviewCtx, host: HTMLElement }>()
const review = useReview(props.ctx, props.host)
const { api, picker: { active, hovered, picked, clear }, pins, busy, failed, refresh } = review
const tour = useTour(review, props.ctx)
/** One comment during the walk, then back to it; outside it they go on commenting until they stop. */
async function save(text: string, voice: boolean) {
  await review.save(text, voice)
  if (tour.open && !failed.value) active.value = false
}
</script>

<template>
  <Ended
    v-if="tour.ended"
    :sent="tour.ended.sent"
  />
  <template v-else>
    <PinLayer v-bind="{ pins, tour }" />
    <Ring
      v-if="tour.place.el && !active"
      :el="tour.place.el"
    />
    <PickLayer
      v-bind="{ active, hovered, picked, api, busy, failed, root: ctx.root }"
      @save="save"
      @cancel="clear"
    />
    <TourCard
      v-if="tour.open"
      v-show="!active"
      v-bind="{ tour, api, on: !active }"
      @changed="refresh"
    />
    <ReviewPill
      v-bind="{ active, tour }"
      @toggle="active = !active"
    />
  </template>
</template>
