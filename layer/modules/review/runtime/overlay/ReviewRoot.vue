<script setup lang="ts">
import { ref } from 'vue'
import { useReview } from './useReview'
import Composer from './Composer.vue'
import PickBox from './PickBox.vue'
import PinLayer from './PinLayer.vue'
import ReviewPill from './ReviewPill.vue'
import type { ReviewCtx } from './types'

const props = defineProps<{ ctx: ReviewCtx, host: HTMLElement }>()
const { api, picker, pins, state, busy, save, refresh } = useReview(props.ctx, props.host)
const open = ref<string>()
const { active, hovered, picked } = picker
</script>

<template>
  <PinLayer
    v-model="open"
    :pins="pins"
    :api="api"
    @changed="refresh"
  />
  <PickBox
    v-if="active"
    :el="picked ?? hovered"
    :locked="!!picked"
    :root="ctx.root"
  />
  <Composer
    v-if="picked"
    :el="picked"
    :api="api"
    :busy="busy"
    @save="save"
    @cancel="picker.clear"
    @widen="picker.widen"
    @narrow="picker.narrow"
  />
  <ReviewPill
    :active="active"
    :pins="pins"
    :state="state"
    :api="api"
    @toggle="active = !active"
    @open="open = $event"
    @changed="refresh"
  />
</template>
