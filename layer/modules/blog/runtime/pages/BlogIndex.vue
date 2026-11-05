<script setup lang="ts">
import type { BlogRuntimeConfig } from '../types'
import { useBlogCopy, useBlogPosts } from '../composables/useBlogPosts'
import { postType } from '../utils/meta'
import BlogPostCards from '../components/BlogPostCards.vue'
import BlogTypeFilter from '../components/BlogTypeFilter.vue'

const { prefix, title, readTime } = useRuntimeConfig().public.foundryBlog as BlogRuntimeConfig
const [{ data: posts }, { data: copy }] = await Promise.all([useBlogPosts(), useBlogCopy()])

const type = ref<string>()
const shown = computed(() => posts.value.filter(post => !type.value || postType(post, copy.value) === type.value))

const description = copy.value.description
useSeoMeta({ title, ogTitle: title, ...(description && { description, ogDescription: description }) })
useHead({
  link: [{ rel: 'alternate', type: 'application/rss+xml', title, href: `${prefix}/rss.xml` }],
})
</script>

<template>
  <div data-foundry-blog="index">
    <UPageHeader
      :headline="copy.eyebrow"
      :title="copy.heading || title"
      :description="copy.description"
    />
    <UPageBody>
      <BlogTypeFilter
        v-if="copy.types"
        v-model="type"
        :types="copy.types"
        :all-label="copy.allLabel"
        :label="copy.filterLabel"
      />
      <BlogPostCards
        :posts="shown"
        :copy="copy"
        :read-time="readTime"
      />
      <BlogIndexAfter :posts="posts" />
    </UPageBody>
  </div>
</template>
