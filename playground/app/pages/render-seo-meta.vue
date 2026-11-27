<script setup lang="ts">
// Production SEO smoke target (product-validator-2q0). scripts/seo-smoke.mjs
// serves the built .output and asserts these exact values. They are sentinels,
// so no site-level default (site.description, @nuxtjs/seo inference) can stand
// in for a useSeoMeta call that was silently dropped.
import expected from '~~/seo-smoke.json'

definePageMeta({ key: 'render-seo-meta' })
useSeoMeta(expected)
</script>

<template>
  <div data-testid="render-seo-meta-page">
    <p>render-seo-meta: sets description and og:description through useSeoMeta for the production SEO smoke.</p>
  </div>
</template>
