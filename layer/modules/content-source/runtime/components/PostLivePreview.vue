<script setup lang="ts">
import { useLivePreview } from '@payloadcms/live-preview-vue'
import type { BlogPost } from '../../../blog/runtime/types'
import BlogPostView from '../../../blog/runtime/components/BlogPostView.vue'

// Payload live preview inside the admin iframe: the form state replaces the post as it
// is typed, routed through the site's own live endpoint (a cross-site iframe never
// sends the admin's cookie to the CMS).
const props = defineProps<{ initial: BlogPost, token: { exp: string, sig: string } }>()

// Server-only config, serialised into this page's payload alone (not every page's).
const serverURL = useState('foundry:live-preview-origin', () => {
  const { payload } = useRuntimeConfig() as { payload?: { livePreviewUrl?: string, url?: string } }
  return (payload?.livePreviewUrl || payload?.url || '').replace(/\/+$/, '')
})
const { data: post } = useLivePreview<BlogPost>({
  initialData: props.initial,
  serverURL: serverURL.value,
  depth: 1,
  requestHandler: ({ data, endpoint }) => fetch(`/api/_foundry/content/live/${endpoint}?${new URLSearchParams(props.token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }),
})
</script>

<template>
  <BlogPostView
    v-if="post"
    :post="post"
    data-cms-preview
  />
</template>
