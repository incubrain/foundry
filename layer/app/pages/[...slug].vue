<script setup lang="ts">
import type { ContentNavigationItem } from '@nuxt/content'
import type { ContentDoc } from '../composables/useContentPage'

// The catch-all is the only surface that 404s when a route has no matching
// content document. Layouts read from the shared content context — they do
// not fetch and do not throw.
const route = useRoute()
const { collection, getPage, setContext, context } = useContentPage()

const { data: page, error } = await getPage()

// A source that is down and holds no copy: an error page, never a blank one.
if (error.value && (error.value.statusCode ?? 0) >= 500) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.statusMessage, fatal: true })
}

if (!page.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Page not found',
    fatal: true,
  })
}

// A page from the content source names its own layout.
const appLayout = (page.value as { appLayout?: string }).appLayout
if (appLayout) setPageLayout(appLayout as Parameters<typeof setPageLayout>[0])

// Literal query values, not getters — see useContentPage.getPage() for why.
const { data: surround } = await useFetch<Array<ContentNavigationItem | null>>(
  '/api/_foundry/content/surround',
  {
    key: `surround-${collection.value}-${route.path}`,
    query: {
      collection: collection.value,
      path: route.path,
      fields: 'title,description,label',
    },
    default: () => [],
    watch: [() => route.path, collection],
  },
)

watchEffect(() => {
  if (!page.value || page.value.path !== route.path) return
  setContext(page.value as unknown as Record<string, unknown>, {
    surround: surround.value,
  })
})
</script>

<template>
  <div>
    <UPageHero
      v-if="page?.hero && (page?.title || page?.description)"
      :title="page?.title"
      :description="page?.description"
    />
    <ContentRenderer
      v-if="context?.page"
      :key="(context.page as ContentDoc).path"
      :value="context.page"
    />
  </div>
</template>
