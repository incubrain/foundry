<script setup lang="ts">
import type { BlogPost } from '@incubrain/foundry/modules/blog/index'

// Overrides the layer's empty BlogPostAfter: ends every post without a
// per-post `::component` in the Markdown.
defineProps<{ post: BlogPost }>()
</script>

<template>
  <p
    data-example="post-after"
    class="mx-auto max-w-170 border-t border-default pt-6 text-sm text-muted"
  >
    Written in Markdown; it went live at its publishAt with no rebuild.
  </p>
</template>
