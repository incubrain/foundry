import { defineContentConfig, defineCollection, z } from '@nuxt/content'

import {
  baseConfigSchema,
  basePageSchema,
  baseNavigationSchema,
} from '@incubrain/foundry/schemas'

const link = z.object({ label: z.string(), to: z.string() })

// The site's own header and footer (app/components/app/) also read a label for each
// menu and for the mark, the Start button, and the footer's line with its maker.
const navigationSchema = baseNavigationSchema.extend({
  header: baseNavigationSchema.shape.header.extend({
    label: z.string().optional(),
    top: z.string().optional(),
    action: link.optional(),
  }),
  footer: baseNavigationSchema.shape.footer.extend({
    label: z.string().optional(),
    note: z.string().optional(),
    maker: link.optional(),
  }),
})

export default defineContentConfig({
  collections: {
    // Pages collection
    pages: defineCollection({
      type: 'page',
      source: {
        include: 'pages/**/*.md',
        prefix: '/',
      },
      schema: basePageSchema,
    }),

    // Site config
    config: defineCollection({
      type: 'data',
      source: {
        include: 'config/site.yml',
      },
      schema: baseConfigSchema,
    }),

    // Navigation
    navigation: defineCollection({
      type: 'data',
      source: {
        include: 'config/navigation.yml',
      },
      schema: navigationSchema,
    }),
  },
})
