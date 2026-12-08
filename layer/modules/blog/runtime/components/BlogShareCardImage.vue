<script setup lang="ts">
import type { BlogPostSummary } from '../types'

// Reads the (possibly scoped) route; see BlogShareCard.vue.
const props = defineProps<{ post: BlogPostSummary }>()
defineOgImageComponent('Landing', { title: props.post.title, description: props.post.description })
</script>

<template>
  <span hidden />
</template>
