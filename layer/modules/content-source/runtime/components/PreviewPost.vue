<script setup lang="ts">
import type { BlogPost } from '../../../blog/runtime/types'
import BlogPostView from '../../../blog/runtime/components/BlogPostView.vue'
import { usePreviewBridge } from '../composables/usePreviewBridge'

// A post on the preview page, static or live: the same view the live post uses, over
// whatever the framing app has drafted (the preview bridge).
const props = defineProps<{ post: BlogPost }>()
const shown = usePreviewBridge(toRef(props, 'post'))
</script>

<template>
  <BlogPostView
    :post="shown"
    data-cms-preview
  />
</template>

<!-- Yellow #FFC700 with #111111 words is the bridge's fixed mark, whatever the site's colours. -->
<style>
::highlight(foundry-bridge) { background-color: #ffc700; color: #111111; }
.foundry-bridge-new, .foundry-bridge-new *, .foundry-bridge-mark, .foundry-bridge-mark * { background-color: #ffc700; color: #111111; }
.foundry-bridged [data-cms-preview] .prose:not([data-first-version] .prose) > * { cursor: pointer; }
.foundry-bridged [data-cms-preview] .prose:not([data-first-version] .prose) > :hover:not(.foundry-bridge-new, .foundry-bridge-mark) { background-color: rgb(255 199 0 / 0.14); }
</style>
