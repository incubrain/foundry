<script setup lang="ts">
// After End review: the dev server is stopping and Polaris is in front. A tab the browser won't let us close says so.
import { leave } from './useEnd'
</script>

<template>
  <div
    class="ended"
    role="status"
  >
    <div class="card">
      <b>Review sent — Polaris has it.</b>
      <p class="soft">
        Every open comment goes to one agent run. This dev server is stopping;
        Polaris shows a Verify item when the fixes are ready.
      </p>
      <div class="row">
        <span class="grow" />
        <button
          class="go"
          @click="leave"
        >
          Close this tab
        </button>
      </div>
    </div>
  </div>
</template>
