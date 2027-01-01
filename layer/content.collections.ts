import { z, property } from '@nuxt/content'
import { ICON_LIBRARIES } from './shared/constants'
import { defineSitemapSchema } from '@nuxtjs/seo/content'
import { SITE_KINDS, WEEKDAYS } from './shared/business-facts'
import { applyContentLastmod } from './shared/sitemap'

// Business facts (product-validator-j9u.5): one block describes the business
// once; `useOrganizationSchema` renders it into the schema graph, BookingLink
// into wa.me/tel: links. Only `name` is required — a local business without a
// legal name or founding year still gets a valid identity node.
const offerSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  price: z.number().optional(),
  currency: z.string().optional(),
  url: z.string().optional(),
  image: z.string().optional(),
})

export const baseConfigSchema = z.object({
  // Picks the schema type set — see SITE_KINDS in shared/business-facts.ts.
  kind: z.enum(SITE_KINDS).optional(),
  business: z.object({
    name: z.string(),
    legalName: z.string().optional(),
    foundingYear: z.number().optional(),
    logo: property(z.string().optional()).editor({ input: 'media' }),
    mission: z.string().optional(),
    type: z.string().optional(),
    telephone: z.string().optional(),
    whatsapp: z.string().optional(),
    email: z.string().optional(),
    address: z.object({
      street: z.string().optional(),
      locality: z.string().optional(),
      region: z.string().optional(),
      postalCode: z.string().optional(),
      country: z.string().optional(),
    }).optional(),
    geo: z.object({ latitude: z.number(), longitude: z.number() }).optional(),
    hours: z.array(z.object({
      days: z.array(z.enum(WEEKDAYS)),
      opens: z.string(),
      closes: z.string(),
    })).optional(),
    priceRange: z.string().optional(),
    checkinTime: z.string().optional(),
    checkoutTime: z.string().optional(),
    amenities: z.array(z.string()).optional(),
    offers: z.array(offerSchema).optional(),
    events: z.array(z.object({
      name: z.string(),
      startDate: z.string(),
      endDate: z.string().optional(),
      description: z.string().optional(),
      url: z.string().optional(),
    })).optional(),
    category: z.string().optional(),
    operatingSystem: z.string().optional(),
    booking: z.object({
      url: z.string().optional(),
      message: z.string().optional(),
    }).optional(),
  }),
  socials: z.record(z.string(), z.string()).optional(),
  // Copy for the blog module's pages (product-validator-2su). Every key is
  // optional; an unset key renders the page exactly as before it existed.
  blog: z
    .object({
      eyebrow: z.string().optional(),
      // The /blog <h1>; `foundry.blog.title` when unset.
      heading: z.string().optional(),
      description: z.string().optional(),
      // Shown when no post (or none of the filtered type) is live.
      empty: z.string().optional(),
      // Post tag → label. `types` also renders the filter on /blog.
      types: z.record(z.string(), z.string()).optional(),
      pillars: z.record(z.string(), z.string()).optional(),
      allLabel: z.string().optional(),
      filterLabel: z.string().optional(),
      // Turns on the post byline; the avatar shows on this author's posts.
      author: z
        .object({
          name: z.string(),
          avatar: property(z.string().optional()).editor({ input: 'media' }),
        })
        .optional(),
      // "How this has changed", under a post answered again.
      revisions: z
        .object({
          heading: z.string().optional(),
          intro: z.string().optional(),
          first: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
})

export const baseFaqSchema = z.object({
  type: z.string(),
  label: z.string(),
  icon: property(z.string()).editor({
    input: 'icon',
    iconLibraries: [...ICON_LIBRARIES],
  }),
  color: z.enum(['error', 'warning', 'success', 'info']),
  items: z.array(
    z.object({
      label: z.string(),
      content: z.string(),
    }),
  ),
})

export const basePageSchema = z.object({
  label: z.string().optional(),
  title: z.string(),
  description: z.string().optional(),
  excerpt: z.string().optional(),
  image: property(z.string().optional()).editor({ input: 'media' }),
  navigation: z.boolean().optional(),
  layout: z.string().optional(),
  // Opt-in (product-validator-4bc): `hero: true` makes the catch-all render an
  // automatic UPageHero from `title`/`description`. It used to default to true,
  // which stacked a duplicate <h1> above every page that builds its own hero
  // (landing pages, article layouts, section-based pages).
  hero: z.boolean().optional().default(false),
  // Answer-first content (product-validator-m0f.7): a direct, quotable
  // summary an author sets once in frontmatter instead of hand-placing an
  // AnswerBlock in every article body. Optional and additive — existing
  // pages without it render exactly as before.
  answer: z.string().optional(),
  // Article schema + sitemap lastmod (product-validator-j9u.4 / j9u.3).
  // `date` is first publication, `updated` the last substantive edit; the
  // sitemap's lastmod comes from `updated ?? date`, never the build time.
  date: z.date().optional(),
  updated: z.date().optional(),
  // The Article's author as a Person with profile links (url, sameAs).
  author: z.object({
    name: z.string(),
    url: z.string().optional(),
    sameAs: z.array(z.string()).optional(),
  }).optional(),
  // Whole-page source citations, rendered as a visible "Sources" list by
  // layouts that support it (currently `article`). Optional and additive,
  // same rationale as `answer` above.
  sources: z
    .array(
      z.object({
        label: z.string(),
        href: z.string(),
      }),
    )
    .optional(),
  links: z
    .array(
      z.object({
        label: z.string(),
        icon: property(z.string().optional()).editor({
          input: 'icon',
          iconLibraries: [...ICON_LIBRARIES],
        }),
        to: z.string(),
        target: z.string().optional(),
      }),
    )
    .optional(),
})

// Blog posts (product-validator-3bd.1). Consumers opt in by declaring a `blog`
// page collection with this schema and enabling `foundry.blog` — see
// modules/blog/README.md. `publishAt` is an ISO 8601 UTC string (`Z`), written
// by the `foundry-blog` CLI; a post is LIVE when `draft` is false and
// `publishAt` <= now, decided per request (never at build, never in SQL).
export const baseBlogSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  publishAt: z.string(),
  draft: z.boolean().optional().default(false),
  updatedAt: z.string().optional(),
  canonical: z.string().url().optional(),
  author: z.string().optional(),
  tags: z.array(z.string()).default([]),
  image: z
    .object({
      src: property(z.string()).editor({ input: 'media' }),
      alt: z.string(),
    })
    .optional(),
  // Producer record id, e.g. `polaris:article/<id>` — links a post back to its source.
  source: z.string().optional(),
  // Whole minutes; computed at build by the blog module unless set here.
  readTime: z.number().optional(),
})

// Reusable navigation link schema
const navigationLinkSchema = z.object({
  label: z.string(),
  to: z.string(),
  icon: property(z.string().optional()).editor({
    input: 'icon',
    iconLibraries: [...ICON_LIBRARIES],
  }),
  target: z.string().optional(),
})

// Navigation link with children (for footer columns)
const navigationColumnSchema = navigationLinkSchema.extend({
  children: z.array(navigationLinkSchema).optional(),
})

export const bannerSchema = z.object({
  title: z.string().optional(),
  icon: z.string().optional(),
  color: z
    .enum(['primary', 'neutral', 'success', 'warning', 'error'])
    .optional(),
  to: z.string().optional(),
  target: z.string().optional(),
  close: z.boolean().optional(),
  actions: z
    .array(
      z.object({
        label: z.string(),
        to: z.string().optional(),
        icon: z.string().optional(),
        color: z.string().optional(),
        size: z.string().optional(),
        variant: z.string().optional(),
      }),
    )
    .optional(),
})

export const baseTeamSchema = z.object({
  slug: z.string(),
  isFounder: z.boolean().optional().default(false),
  givenName: z.string(),
  surname: z.string(),
  email: z.string().email().optional(),
  role: z.string().optional(),
  bio: z.string().optional(),
  avatar: z.object({
    src: property(z.string()).editor({ input: 'media' }),
    alt: z.string(),
  }),
  links: z
    .array(
      z.object({
        label: z.string(),
        url: z.string().url(),
        icon: property(z.string().optional()).editor({
          input: 'icon',
          iconLibraries: [...ICON_LIBRARIES],
        }),
      }),
    )
    .optional(),
})

export const baseNavigationSchema = z.object({
  // inherit broken for nuxt/ui pending fix: https://github.com/nuxt/ui/issues/5919
  // banner: property(z.object({})).inherit('@nuxt/ui/components/Banner.vue'),
  banner: property(bannerSchema),
  header: z.object({
    title: z.string().optional(),
    socials: z.record(z.string(), z.string()).optional(),
    navigation: z.array(navigationLinkSchema).optional(),
    showSearch: z.boolean().optional().default(false),
    showColorMode: z.boolean().optional().default(false),
  }),
  footer: z.object({
    columns: z.array(navigationColumnSchema).optional(),
    bottom: z.array(navigationLinkSchema).optional(),
  }),
})

/**
 * `sitemap` field for a page collection (product-validator-j9u.3): opts it into
 * @nuxtjs/sitemap's content source with `lastmod` from frontmatter
 * `updated ?? date`, never the build time. Built on this file's `z` so it
 * matches `basePageSchema` — a zod instance mismatch silently drops the field.
 * Consumers defining their own page collection:
 * `schema: basePageSchema.extend({ sitemap: contentSitemapField('pages') })`.
 */
export const contentSitemapField = (collection: string) =>
  defineSitemapSchema({ z, name: collection, onUrl: applyContentLastmod })
