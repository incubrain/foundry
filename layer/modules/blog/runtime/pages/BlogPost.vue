<script setup lang="ts">
import { useBlogPost } from '../composables/useBlogPosts'
import { useBlogSeo } from '../composables/useBlogSeo'
import BlogPostView from '../components/BlogPostView.vue'

const { data: post, error } = await useBlogPost(String(useRoute().params.slug))

// Missing, draft and scheduled all look the same from outside: a plain 404.
if (error.value || !post.value) {
  throw createError({ statusCode: 404, statusMessage: 'Post not found', fatal: true })
}
useBlogSeo(post.value)
</script>

<template>
  <BlogPostView
    v-if="post"
    :post="post"
  />
</template>
