<script setup lang="ts">
import type { BlogPost } from '../types'

// Rendered after every post body. Empty here: a site defines its own
// `BlogPostAfter` component (same name) to end each post with its own footer.
defineProps<{ post: BlogPost }>()
</script>

<template>
  <template v-if="false" />
</template>
