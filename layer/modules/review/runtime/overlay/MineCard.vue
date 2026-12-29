<script setup lang="ts">
// One of the operator's own comments, theirs to change until the review is finished.
import { computed } from 'vue'
import CardHead from './CardHead.vue'
import MineFoot from './MineFoot.vue'
import PlaceNote from './PlaceNote.vue'
import StopWords from './StopWords.vue'
import { useCardActions } from './useCardActions'
import { useKeys } from './useKeys'
import type { ReviewApi } from './api'
import type { Tour } from './useTour'

const props = defineProps<{ tour: Tour, api: ReviewApi, on: boolean }>()
const emit = defineEmits<{ changed: [] }>()
const { mine, place, leave } = props.tour
const act = useCardActions(props.api, () => mine.stop?.id ?? '', () => emit('changed'))
const last = computed(() => mine.index >= mine.list.length - 1)
const next = () => (last.value ? leave() : mine.show(mine.index + 1))
const back = () => mine.show(mine.index - 1)
useKeys(() => props.on && act.mode.value === 'view', { ArrowRight: next, Enter: next, ArrowLeft: back, Escape: leave })
</script>

<template>
  <CardHead
    :text="`Comment ${mine.index + 1} of ${mine.list.length}`"
    @leave="leave"
  />
  <StopWords
    v-if="mine.stop"
    :stop="mine.stop"
  />
  <PlaceNote
    :state="place.state"
    @show="place.find"
  />
  <MineFoot
    v-bind="{ act, api, tour, last }"
    @back="back"
    @next="next"
  />
</template>
