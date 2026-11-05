import { defineContentConfig, defineCollection } from '@nuxt/content'
import { baseBlogSchema } from '@incubrain/foundry/schemas'

export default defineContentConfig({
  collections: {
    blog: defineCollection({ type: 'page', source: { include: 'blog/**/*.md', prefix: '/blog' }, schema: baseBlogSchema }),
  },
})
