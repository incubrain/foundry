<script setup lang="ts">
// Under a comment: its editor while editing or adding context; Edit / Add context / Delete while it is still yours
// (before End review hands it to a run); the verify bar once an agent says it is fixed.
import CardActions from './CardActions.vue'
import CardEditor from './CardEditor.vue'
import VerifyBar from './VerifyBar.vue'
import type { ReviewApi } from './api'
import type { useCardActions } from './useCardActions'
import type { Pin } from './useAnchors'

defineProps<{ pin: Pin, api: ReviewApi, editable: boolean, act: ReturnType<typeof useCardActions> }>()
defineEmits<{ changed: [] }>()
</script>

<template>
  <CardEditor
    v-if="act.mode.value !== 'view'"
    :api="api"
    :mode="act.mode.value"
    :text="pin.thread.root.text"
    @save="act.save"
    @cancel="act.setMode('view')"
  />
  <CardActions
    v-else-if="editable"
    :act="act"
  />
  <VerifyBar
    v-else-if="pin.state === 'fixed'"
    :id="pin.thread.root.id"
    :api="api"
    @done="$emit('changed')"
  />
</template>
