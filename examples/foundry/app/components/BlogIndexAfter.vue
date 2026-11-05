<script setup lang="ts">
import type { BlogPostSummary } from '@incubrain/foundry/modules/blog/index'

// Overrides the layer's empty BlogIndexAfter: a line under the post list.
defineProps<{ posts: BlogPostSummary[] }>()
</script>

<template>
  <p
    data-example="index-after"
    class="mt-8 text-sm text-muted"
  >
    New posts land here as they go live. <ULink to="/blog/rss.xml">Subscribe by RSS</ULink>
  </p>
</template>
