<script setup lang="ts">
// The end of the walk. Finishing is a click, never a key: it hands the comments over.
import { computed } from 'vue'
import CardHead from './CardHead.vue'
import { summary } from './stops'
import { useKeys } from './useKeys'
import type { Tour } from './useTour'

const props = defineProps<{ tour: Tour, on: boolean }>()
const { walk, finish, leave } = props.tour
const said = computed(() => summary(props.tour.counts.right, props.tour.counts.again, props.tour.counts.added))
useKeys(() => props.on, { ArrowLeft: walk.back, Escape: leave })
</script>

<template>
  <CardHead
    :text="walk.stops.length ? 'That was everything' : 'Nothing new to look at'"
    @leave="leave"
  />
  <p v-if="said">
    {{ said }}
  </p>
  <p
    v-if="finish.note || walk.unread"
    class="soft warn"
  >
    {{ finish.note || 'Polaris could not list the other changes, so there may be more.' }}
  </p>
  <div class="row">
    <button
      class="ghost"
      :disabled="!walk.stops.length || finish.busy"
      @click="walk.back"
    >
      Back
    </button>
    <span class="grow" />
    <button
      class="go"
      :disabled="finish.busy"
      @click="finish.finish"
    >
      {{ finish.label }}
    </button>
  </div>
</template>
