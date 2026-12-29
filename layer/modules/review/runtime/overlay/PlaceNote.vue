<script setup lang="ts">
import type { PlaceState } from './usePlace'

defineProps<{ state: PlaceState }>()
defineEmits<{ show: [] }>()
const NOTES: Record<PlaceState, string> = {
  found: '',
  looking: 'Finding it on the site…',
  hidden: 'This part is on the page, but hidden right now',
  gone: 'This part is no longer on the page',
  nowhere: 'This one has no single place on the page',
  away: 'You are on another page',
}
</script>

<template>
  <p
    v-if="NOTES[state]"
    class="place"
    role="status"
  >
    {{ NOTES[state] }}
    <button
      v-if="state === 'away'"
      class="link"
      @click="$emit('show')"
    >
      Take me back
    </button>
  </p>
</template>
