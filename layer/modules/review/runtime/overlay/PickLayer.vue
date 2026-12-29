<script setup lang="ts">
// Pick mode's two pieces: the outline under the pointer (locked once clicked) and the composer under the pick.
import Composer from './Composer.vue'
import PickBox from './PickBox.vue'
import type { ReviewApi } from './api'

defineProps<{ active: boolean, hovered: Element | null, picked: Element | null, api: ReviewApi, busy: boolean, failed?: boolean, root?: string }>()
defineEmits<{ save: [text: string, voice: boolean], cancel: [] }>()
</script>

<template>
  <PickBox
    v-if="active"
    :el="picked ?? hovered"
    :locked="!!picked"
    :root="root"
  />
  <Composer
    v-if="picked"
    :el="picked"
    :api="api"
    :busy="busy"
    :failed="failed"
    :root="root"
    @save="(t, v) => $emit('save', t, v)"
    @cancel="$emit('cancel')"
  />
</template>
