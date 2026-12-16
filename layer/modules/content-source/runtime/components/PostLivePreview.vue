<script setup lang="ts">
import { useLivePreview } from '@payloadcms/live-preview-vue'
import type { BlogPost } from '../../../blog/runtime/types'
import BlogPostView from '../../../blog/runtime/components/BlogPostView.vue'

// Payload live preview inside the admin iframe: the form state replaces the post as it
// is typed, routed through the site's own live endpoint (a cross-site iframe never
// sends the admin's cookie to the CMS).
const props = defineProps<{ initial: BlogPost, token: { pid: string, exp: string, sig: string } }>()

// Server-only config, serialised into this page's payload alone (not every page's).
const serverURL = useState('foundry:live-preview-origin', () => {
  const { payload } = useRuntimeConfig() as { payload?: { livePreviewUrl?: string, url?: string } }
  return (payload?.livePreviewUrl || payload?.url || '').replace(/\/+$/, '')
})
// The last post that rendered: a refused or failed read keeps it, where its error body would blank the page.
let shown = props.initial
const { data: post } = useLivePreview<BlogPost>({
  initialData: props.initial,
  serverURL: serverURL.value,
  depth: 1,
  // Not Payload's `endpoint`: it ends in `initialData.id`, and a BlogPost has none. The token names the post.
  requestHandler: async ({ data }) => {
    const { pid, ...token } = props.token
    const res = await fetch(`/api/_foundry/content/live/posts/${pid}?${new URLSearchParams(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) shown = await res.json() as BlogPost
    return Response.json(shown)
  },
})
</script>

<template>
  <BlogPostView
    v-if="post"
    :post="post"
    data-cms-preview
  />
</template>
