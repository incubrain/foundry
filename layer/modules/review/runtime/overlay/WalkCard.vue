<script setup lang="ts">
// One stop of the walk: what they asked, what changed, and their answer.
import { ref, watch } from 'vue'
import CardHead from './CardHead.vue'
import IterateBox from './IterateBox.vue'
import PlaceNote from './PlaceNote.vue'
import StopWords from './StopWords.vue'
import WalkFoot from './WalkFoot.vue'
import { useKeys } from './useKeys'
import type { ReviewApi } from './api'
import type { Tour } from './useTour'

const props = defineProps<{ tour: Tour, api: ReviewApi, on: boolean }>()
const { walk, place, leave } = props.tour
const iterating = ref(false)
const iterate = () => (iterating.value = true)
watch(() => walk.stop?.id, () => (iterating.value = false))
useKeys(() => props.on && !iterating.value, { ArrowRight: walk.right, Enter: walk.right, ArrowLeft: walk.back, i: iterate, Escape: leave })
</script>

<template>
  <CardHead
    :text="`${walk.index + 1} of ${walk.stops.length}`"
    @leave="leave"
  />
  <StopWords
    v-if="walk.stop"
    :stop="walk.stop"
    :note="walk.answer?.note"
  />
  <PlaceNote
    :state="place.state"
    @show="place.find"
  />
  <IterateBox
    v-if="iterating"
    v-bind="{ api, busy: walk.busy, failed: walk.failed }"
    @send="(text, voice) => walk.iterate(text, voice, place.el)"
    @cancel="iterating = false"
  />
  <WalkFoot
    v-else
    :walk="walk"
    @iterate="iterate"
  />
</template>
