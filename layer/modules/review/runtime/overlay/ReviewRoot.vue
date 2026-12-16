<script setup lang="ts">
import { ref } from 'vue'
import { useReview } from './useReview'
import Ended from './Ended.vue'
import PickLayer from './PickLayer.vue'
import PinLayer from './PinLayer.vue'
import ReviewPill from './ReviewPill.vue'
import Slideover from './Slideover.vue'
import type { ReviewCtx } from './types'

const props = defineProps<{ ctx: ReviewCtx, host: HTMLElement }>()
const { api, picker, pins, here, state, busy, save, refresh } = useReview(props.ctx, props.host)
const { active, hovered, picked } = picker
const list = ref(false)
const focus = ref<string>()
const ended = ref(false)
const open = (id: string) => [focus.value, list.value] = [id, true]
</script>

<template>
  <Ended v-if="ended" />
  <template v-else>
    <PinLayer
      :pins="here"
      @open="open"
    />
    <PickLayer
      v-bind="{ active, hovered, picked, api, busy, root: ctx.root }"
      @save="save"
      @cancel="picker.clear"
    />
    <Slideover
      v-if="list"
      v-bind="{ pins, api, state, focus }"
      @close="list = false"
      @changed="refresh"
    />
    <ReviewPill
      v-bind="{ active, list, pins, state, api }"
      @toggle="active = !active"
      @list="list = !list"
      @changed="refresh"
      @ended="ended = true"
      @logs="list = true"
    />
  </template>
</template>
