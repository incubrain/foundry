<script setup lang="ts">
// After Finish review, for a page nobody could close: Polaris closes its own window, a browser tab may refuse.
import { leave } from './useFinish'

defineProps<{ sent: boolean }>()
</script>

<template>
  <div
    class="ended"
    role="status"
  >
    <div class="card">
      <b>Review finished</b>
      <p class="soft">
        {{ sent ? 'An agent has your comments. Polaris shows the fixes when they are ready.' : 'Nothing was left for an agent to do.' }}
      </p>
      <div class="row">
        <span class="grow" />
        <button
          class="go"
          @click="leave"
        >
          Close
        </button>
      </div>
    </div>
  </div>
</template>
