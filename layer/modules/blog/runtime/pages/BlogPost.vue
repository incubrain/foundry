<script setup lang="ts">
import type { BlogRuntimeConfig } from '../types'
import { useBlogCopy, useBlogPost } from '../composables/useBlogPosts'
import { useBlogSeo } from '../composables/useBlogSeo'
import BlogPostHeader from '../components/BlogPostHeader.vue'

const { prefix, readTime, postImage, readingWidth, typography } = useRuntimeConfig().public.foundryBlog as BlogRuntimeConfig
const [{ data: post, error }, { data: copy }] = await Promise.all([useBlogPost(String(useRoute().params.slug)), useBlogCopy()])

// Missing, draft and scheduled all look the same from outside: a plain 404.
if (error.value || !post.value) {
  throw createError({ statusCode: 404, statusMessage: 'Post not found', fatal: true })
}
useBlogSeo(post.value)
</script>

<template>
  <div
    v-if="post"
    data-foundry-blog="post"
  >
    <BlogPostHeader
      :post="post"
      :copy="copy"
      :prefix="prefix"
      :read-time="readTime"
    />
    <NuxtImg
      v-if="postImage && post.image"
      :src="post.image.src"
      :alt="post.image.alt"
      class="mx-auto aspect-video w-full max-w-260 rounded-xl object-cover"
    />
    <UPageBody
      class="mx-auto"
      :class="{ 'max-w-3xl': !readingWidth }"
      :style="readingWidth ? { maxWidth: readingWidth } : undefined"
    >
      <ContentRenderer
        :value="post"
        class="prose prose-lg max-w-none"
        :class="{ 'foundry-reading': typography }"
      />
    </UPageBody>
    <BlogPostAfter :post="post" />
  </div>
</template>
