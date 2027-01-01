<script setup lang="ts">
import type { BlogPost, BlogRuntimeConfig } from '../types'
import { useBlogCopy } from '../composables/useBlogPosts'
import BlogPostHeader from './BlogPostHeader.vue'
import BlogPostRevisions from './BlogPostRevisions.vue'

// One post: header, optional image, body, its history once revised, then the site's `BlogPostAfter`. The live
// page, the secret preview page and a site's own page all render a post through this.
defineProps<{ post: BlogPost }>()

const { prefix, readTime, postImage, readingWidth, typography } = useRuntimeConfig().public.foundryBlog as BlogRuntimeConfig
const { data: copy } = await useBlogCopy()
</script>

<template>
  <div data-foundry-blog="post">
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
    <BlogPostRevisions
      v-if="(post.revisions?.length ?? 0) > 1"
      :post="post"
      :copy="copy.revisions"
      :width="readingWidth"
      :typography="typography"
    />
    <BlogPostAfter :post="post" />
  </div>
</template>
