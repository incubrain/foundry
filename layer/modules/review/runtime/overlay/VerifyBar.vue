<script setup lang="ts">
import { ref } from 'vue'
import type { ReviewApi } from './api'

const props = defineProps<{ id: string, api: ReviewApi }>()
const emit = defineEmits<{ done: [] }>()
const again = ref('')
const failed = ref(false)

async function verdict(v: 'ok' | 'reopen') {
  failed.value = !(await props.api.verify(props.id, v, again.value))
  if (!failed.value) emit('done')
}
const reload = () => location.reload()
const side = [
  { label: 'Reload to see it', run: reload },
  { label: 'Reopen', run: () => verdict('reopen') },
]
</script>

<template>
  <p :class="failed ? 'soft warn' : 'soft'">
    {{ failed ? 'Could not save — try again.' : 'The dev server can take a few seconds to serve a fix.' }}
  </p>
  <input
    v-model="again"
    aria-label="What is still off"
    placeholder="Not right? Say what's still off, then Reopen."
    @keydown.enter="verdict('reopen')"
  >
  <div class="row">
    <button
      v-for="b in side"
      :key="b.label"
      class="ghost"
      @click="b.run"
    >
      {{ b.label }}
    </button>
    <span class="grow" />
    <button
      class="go"
      @click="verdict('ok')"
    >
      Looks right
    </button>
  </div>
</template>
