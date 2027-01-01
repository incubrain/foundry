<script setup lang="ts">
import type { BlogCopy, BlogPost } from '../types'
import { prefixIds } from '../utils/revisions'

// "How this has changed": one row per time the author answered again, newest first, and
// the first version to open in place. Copy: `blog.revisions` in content/config/site.yml.
const props = defineProps<{ post: BlogPost, copy?: BlogCopy['revisions'], width?: string, typography?: boolean }>()

const rows = computed(() => [...props.post.revisions ?? []].reverse())
const first = computed(() => (props.post.firstVersion ? { body: prefixIds(props.post.firstVersion, 'first-') } : undefined))
</script>

<template>
  <section
    class="mx-auto mt-14 w-full text-lg"
    :class="{ 'max-w-3xl': !width }"
    :style="width ? { maxWidth: width } : undefined"
    data-foundry-revisions
  >
    <h2 class="mb-4 text-3xl font-bold text-highlighted">
      {{ copy?.heading ?? 'How this has changed' }}
    </h2>
    <p class="mb-5 text-muted">
      {{ copy?.intro ?? 'This has been answered again since it was first written.' }}
    </p>
    <ol>
      <li
        v-for="(row, i) in rows"
        :key="row.date + i"
        class="grid gap-x-6 gap-y-1 border-t-3 border-inverted pt-4 pb-5 sm:grid-cols-[9.5rem_1fr]"
      >
        <NuxtTime
          class="font-bold text-highlighted"
          :datetime="row.date"
          time-zone="UTC"
          month="long"
          year="numeric"
        />
        <div class="min-w-0">
          {{ row.note }}
          <details
            v-if="first && i === rows.length - 1"
            class="inline open:mt-2 open:block"
          >
            <summary class="inline cursor-pointer font-semibold text-highlighted underline underline-offset-3 [&::-webkit-details-marker]:hidden">
              {{ copy?.first ?? 'Read the first version' }}
            </summary>
            <div data-first-version>
              <ContentRenderer
                :value="first"
                class="prose mt-4 max-w-none border-s-3 border-default ps-4"
                :class="{ 'foundry-reading': typography }"
              />
            </div>
          </details>
        </div>
      </li>
    </ol>
  </section>
</template>
