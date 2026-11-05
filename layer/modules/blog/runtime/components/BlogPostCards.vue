<script setup lang="ts">
import { useLocale } from '@nuxt/ui/composables/useLocale'
import type { BlogCopy, BlogPostSummary } from '../types'
import { cardMeta } from '../utils/meta'

// The list cards, or the site's empty-state line when there are none. Dates
// follow Nuxt UI's locale, as the card's own date does. (Not the composables
// barrel: it re-exports useEditorMenu, which drags tiptap into the bundle.)
const props = defineProps<{ posts: BlogPostSummary[], copy: BlogCopy, readTime: boolean }>()
const { locale } = useLocale()
const meta = (post: BlogPostSummary) => cardMeta(post, props.copy, { readTime: props.readTime, locale: locale.value.code })
</script>

<template>
  <UBlogPosts v-if="posts.length">
    <UBlogPost
      v-for="post in posts"
      :key="post.path"
      :title="post.title"
      :description="post.description"
      :date="post.publishAt"
      :image="post.image"
      :to="post.path"
    >
      <template
        v-if="meta(post)"
        #date
      >
        {{ meta(post) }}
      </template>
    </UBlogPost>
  </UBlogPosts>
  <p
    v-else-if="copy.empty"
    class="rounded-xl border border-dashed border-accented px-6 py-12 text-center text-muted"
  >
    {{ copy.empty }}
  </p>
</template>
