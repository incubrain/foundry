<script setup lang="ts">
import type { BlogCopy, BlogPost } from '../types'
import { readTimeLabel } from '../utils/meta'

// "[avatar] Name · date · Updated date · N min read" under the post description.
const props = defineProps<{ post: BlogPost, author?: BlogCopy['author'], date: boolean, readTime: boolean }>()

const name = computed(() => props.post.author || props.author?.name)
const avatar = computed(() => (name.value === props.author?.name ? props.author?.avatar : undefined))
const time = computed(() => (props.readTime ? readTimeLabel(props.post.readTime) : undefined))
</script>

<template>
  <p class="mt-6 inline-flex flex-wrap items-center gap-2.5 text-sm text-muted">
    <UAvatar
      v-if="avatar"
      :src="avatar"
      alt=""
    />
    <span v-if="name">{{ name }}</span>
    <span
      v-if="name && date"
      aria-hidden="true"
    >·</span>
    <NuxtTime
      v-if="date"
      :datetime="post.publishAt"
      year="numeric"
      month="long"
      day="numeric"
    />
    <span
      v-if="post.revisedAt && (name || date)"
      aria-hidden="true"
    >·</span>
    <span v-if="post.revisedAt">Updated <NuxtTime
      :datetime="post.revisedAt"
      time-zone="UTC"
      year="numeric"
      month="long"
      day="numeric"
    /></span>
    <span
      v-if="time && (name || date || post.revisedAt)"
      aria-hidden="true"
    >·</span>
    <span v-if="time">{{ time }}</span>
  </p>
</template>
