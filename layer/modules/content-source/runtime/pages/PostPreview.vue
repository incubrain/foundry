<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import type { BlogPost, BlogRuntimeConfig } from '../../../blog/runtime/types'
import { useBlogSeo } from '../../../blog/runtime/composables/useBlogSeo'
import BlogPostView from '../../../blog/runtime/components/BlogPostView.vue'
import BlogShareCard from '../../../blog/runtime/components/BlogShareCard.vue'
import type { ContentSourceRuntimeConfig } from '../types'

// The secret preview page: `<preview>/posts/<slug>?<the source's token params>`. The
// source reads the post as a draft, and only while the token is valid. A source with
// live preview (payload) then streams the CMS admin's unsaved edits into the page.
const route = useRoute()
const slug = String(route.params.slug)
const { livePreview } = useRuntimeConfig().public.foundryContent as ContentSourceRuntimeConfig
const { prefix } = useRuntimeConfig().public.foundryBlog as BlogRuntimeConfig

const { data: initial, error } = await useFetch<BlogPost>('/api/_foundry/content/preview', {
  key: `foundry-preview-${slug}-${JSON.stringify(route.query)}`,
  query: { ...route.query, collection: 'posts', slug },
})
if (error.value || !initial.value) {
  throw createError({ statusCode: error.value?.statusCode ?? 404, statusMessage: error.value?.statusMessage ?? 'Post not found', fatal: true })
}

// Loaded only when the source streams live edits, so fixture and custom sources never
// pull @payloadcms/live-preview-vue.
const Live = livePreview ? defineAsyncComponent(() => import('../components/PostLivePreview.vue')) : null

// Same head as the live post (robots aside: routeRules give <preview>/** its noindex).
const livePath = `${prefix}/${slug}`
useBlogSeo(initial.value, { path: livePath })
</script>

<template>
  <div>
    <component
      :is="Live"
      v-if="Live"
      :initial="initial!"
      :token="{ pid: String(route.query.pid ?? ''), exp: String(route.query.exp ?? ''), sig: String(route.query.sig ?? '') }"
    />
    <BlogPostView
      v-else-if="initial"
      :post="initial"
      data-cms-preview
    />
    <BlogShareCard
      v-if="initial && !initial.image"
      :post="initial"
      :path="livePath"
    />
  </div>
</template>
