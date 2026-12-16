<script setup lang="ts">
import type { ContentDoc } from '../../../../app/composables/useContentPage'

// The secret preview page: `<preview>/pages/<slug>?<the source's token params>`. The source
// reads the page as a draft, and only while the token is valid; the page renders exactly
// as the live one (same document, same ContentRenderer, the page's own layout).
const route = useRoute()
const slug = [route.params.slug].flat().join('/')

const { data: page, error } = await useFetch<ContentDoc & { appLayout?: string }>('/api/_foundry/content/preview', {
  key: `foundry-preview-page-${slug}-${JSON.stringify(route.query)}`,
  query: { ...route.query, collection: 'pages', slug },
})
if (error.value || !page.value) {
  throw createError({ statusCode: error.value?.statusCode ?? 404, statusMessage: error.value?.statusMessage ?? 'Page not found', fatal: true })
}
if (page.value.appLayout) setPageLayout(page.value.appLayout as Parameters<typeof setPageLayout>[0])
useSeoMeta({ title: page.value.seo?.title || page.value.title, description: page.value.seo?.description || page.value.description })
</script>

<template>
  <div data-cms-preview>
    <UPageHero
      v-if="page?.hero && (page?.title || page?.description)"
      :title="page?.title"
      :description="page?.description"
    />
    <ContentRenderer
      v-if="page"
      :value="page"
    />
  </div>
</template>
