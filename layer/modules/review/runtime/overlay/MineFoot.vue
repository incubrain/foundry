<script setup lang="ts">
import CardActions from './CardActions.vue'
import CardEditor from './CardEditor.vue'
import type { ReviewApi } from './api'
import type { useCardActions } from './useCardActions'
import type { Tour } from './useTour'

defineProps<{ act: ReturnType<typeof useCardActions>, api: ReviewApi, tour: Tour, last: boolean }>()
defineEmits<{ back: [], next: [] }>()
</script>

<template>
  <CardEditor
    v-if="act.mode.value !== 'view'"
    v-bind="{ api, mode: act.mode.value, text: tour.mine.stop?.thread?.root.text ?? '' }"
    @save="act.save"
    @cancel="act.setMode('view')"
  />
  <template v-else>
    <CardActions
      v-if="tour.editable"
      :act="act"
    />
    <p
      v-else
      class="place"
    >
      {{ tour.status }}
    </p>
    <div class="row">
      <button
        class="ghost"
        :disabled="!tour.mine.index"
        @click="$emit('back')"
      >
        Back
      </button>
      <span class="grow" />
      <button
        class="go"
        @click="$emit('next')"
      >
        {{ last ? 'Done' : 'Next' }}
      </button>
    </div>
  </template>
</template>
