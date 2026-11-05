<script setup lang="ts">
import type { BlogPostSummary } from '../types'

// Rendered after the post list. Empty here: a site defines its own
// `BlogIndexAfter` component (same name), e.g. a "Subscribe by RSS" line.
defineProps<{ posts: BlogPostSummary[] }>()
</script>

<template>
  <template v-if="false" />
</template>
