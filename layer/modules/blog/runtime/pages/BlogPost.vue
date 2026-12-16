<script setup lang="ts">
import { useBlogPost } from '../composables/useBlogPosts'
import { useBlogSeo } from '../composables/useBlogSeo'
import BlogPostView from '../components/BlogPostView.vue'
import BlogShareCard from '../components/BlogShareCard.vue'

const { data: post, error } = await useBlogPost(String(useRoute().params.slug))

// Missing, draft and scheduled all look the same from outside: a plain 404. A source
// that fails keeps its 5xx, so an outage never reads as a deleted post.
const status = error.value?.statusCode ?? 404
if (status >= 500) throw createError({ statusCode: status, statusMessage: 'The blog is unavailable', fatal: true })
if (error.value || !post.value) {
  throw createError({ statusCode: 404, statusMessage: 'Post not found', fatal: true })
}
useBlogSeo(post.value)
</script>

<template>
  <div v-if="post">
    <BlogPostView :post="post" />
    <BlogShareCard
      v-if="!post.image"
      :post="post"
    />
  </div>
</template>
