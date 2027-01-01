<script setup lang="ts">
import type { BlogCopy, BlogPost } from '../types'
import { postLabels } from '../utils/meta'
import BlogByline from './BlogByline.vue'

const props = defineProps<{ post: BlogPost, copy: BlogCopy, prefix: string, readTime: boolean }>()

// With a "Type · Pillar" eyebrow, the date moves from the headline to the byline.
const eyebrow = computed(() => postLabels(props.post, props.copy).join(' · '))
const byline = computed(() => !!(eyebrow.value || props.copy.author || props.readTime || props.post.revisedAt))
</script>

<template>
  <UPageHeader
    :title="post.title"
    :description="post.description"
  >
    <template #headline>
      <ULink
        v-if="eyebrow"
        :to="prefix"
      >
        {{ eyebrow }}
      </ULink>
      <NuxtTime
        v-else
        :datetime="post.publishAt"
        year="numeric"
        month="long"
        day="numeric"
      />
    </template>
    <BlogByline
      v-if="byline"
      :post="post"
      :author="copy.author"
      :date="!!eyebrow"
      :read-time="readTime"
    />
  </UPageHeader>
</template>
