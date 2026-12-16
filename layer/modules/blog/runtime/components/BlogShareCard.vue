<script setup lang="ts">
import { provide } from 'vue'
import { PageRouteSymbol } from '#app/components/injections'
import type { BlogPostSummary } from '../types'
import BlogShareCardImage from './BlogShareCardImage.vue'

// The generated share card of a post without a cover. nuxt-og-image builds the card's
// URL from the route (path AND query), so the secret preview page renders this with
// `path` = the live post's path: its card URL then equals the live one, and the
// preview token in the query never reaches og:image.
const props = defineProps<{ post: BlogPostSummary, path?: string }>()
if (props.path) {
  const route = useRoute()
  provide(PageRouteSymbol, { ...route, path: props.path, fullPath: props.path, query: {}, hash: '' })
}
</script>

<template>
  <BlogShareCardImage :post="post" />
</template>
