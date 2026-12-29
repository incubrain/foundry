<script setup lang="ts">
// What was asked and what changed. A long request folds, so what changed is always in sight.
import { computed, ref, watch } from 'vue'
import { wordsOf, type Stop } from './stops'

const props = defineProps<{ stop: Stop, note?: string }>()
const LONG = 240
const all = ref(false)
watch(() => props.stop.id, () => (all.value = false))
const parts = computed(() => {
  const { asked, from, changed } = wordsOf(props.stop)
  return [
    { label: from, text: asked, long: !!changed.length && asked.join(' ').length > LONG },
    { label: 'What changed', text: changed },
    { label: 'To iterate', text: props.note ? [props.note] : [] },
  ].filter(p => p.text.length)
})
</script>

<template>
  <div class="words">
    <section
      v-for="p in parts"
      :key="p.label"
    >
      <h2>{{ p.label }}</h2>
      <div :class="{ folded: p.long && !all }">
        <p
          v-for="(line, i) in p.text"
          :key="i"
        >
          {{ line }}
        </p>
      </div>
      <button
        v-if="p.long"
        class="link"
        @click="all = !all"
      >
        {{ all ? 'Show less' : 'Show all' }}
      </button>
    </section>
  </div>
</template>
