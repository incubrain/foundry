# Blog Module — AI Agent Instructions

Blog with render-time scheduling. Posts come from the content source (`layer/modules/content-source`; payload by default, fixture, or a folder); the `foundry-blog` writer (CLI + MCP) writes through the source's `writer.mjs`.

## File Map

```
layer/modules/blog/
├── index.ts                         # Module: pages, endpoints, guard, raw/prerender exclusions (off unless foundry.blog.enabled)
├── README.md                        # User documentation (setup, bin, MCP, leaks)
├── core/
│   ├── post.mjs / post.d.mts        # PURE: postState, isLive, slugify, readMinutes, validatePostInput
│   ├── errors.mjs                   # BlogError (shared with source writers)
│   └── mcp.mjs                      # Stdio MCP server over the source's writer
├── runtime/
│   ├── types.ts
│   ├── composables/                 # useBlogPosts, useBlogPost, useBlogCopy (site.yml `blog:`), useBlogSeo
│   ├── utils/meta.ts                # PURE: postType, postLabels, cardMeta, longDate, readTimeLabel
│   ├── components/                  # BlogPostHeader, BlogByline, BlogPostCards, BlogTypeFilter (imported);
│   │                                #   BlogPostAfter, BlogIndexAfter (registered at priority -1: sites override by name)
│   └── pages/                       # BlogIndex.vue, BlogPost.vue (≤50 lines each)
└── server/
    ├── api/                         # posts.get.ts, post.get.ts → /api/_foundry/blog/*
    ├── routes/rss.xml.get.ts        # <prefix>/rss.xml (reuses rss/server/utils/rss-feed)
    ├── routes/raw.md.get.ts         # /raw<prefix>/<slug>.md — live posts only (Nuxt Content's raw route skips blog)
    ├── middleware/content-guard.ts  # 404 for outside requests to /__nuxt_content/blog/* (dump + query)
    ├── plugins/discovery.ts         # llms.txt / llms-full.txt / sitemap filters
    └── utils/posts.ts               # reads the source (#foundry/content-source) + liveness (also used by /api/_foundry/content/page|surround)
layer/bin/foundry-blog.mjs           # The bin (plain ESM — it runs from node_modules)
layer/modules/content-source/        # The source seam: types, payload + fixture sources, preview page (see its README)
```

## Key Architecture

- **One liveness rule, in JS.** `isLive(row, new Date())` from `core/post.mjs` is the only
  place "live" is decided — the server utils, content API, llms filter and sitemap all call it.
  Filter the ROW a handler is about to return, never the request URL: Nitro routes many
  spellings of one path (encoded, trailing slash) to the same handler.
  Never filter `publishAt` in SQL and never at build time.
- **`core/post.mjs` stays plain ESM with no Node-only imports** — Nuxt imports it for
  `isLive`; the bin imports it for everything. `mcp.mjs` is Node-only
  and must never be imported from `runtime/` or `server/`.
- **The bin has no TypeScript** (Node does not strip types under `node_modules`).
- Pages read through `/api/_foundry/blog/*`; the handlers read the source. There is no
  Markdown post collection.
- The secret preview page (`content-source/runtime/pages/PostPreview.vue`) calls
  `useBlogSeo(post, { path: livePath })`. Its head must equal the live post's, so `useBlogSeo`
  adds no route-derived tag (nuxt-og-image builds a generated card's URL from the current
  route, so a coverless post has no `og:image`). `blog-preview-head.e2e.spec.ts` pins it.
- The `article` layout is NOT reused (it is bound to Nuxt Content collections and `surround`).

## How to Modify

- **New page copy or label:** add it to the `blog` group of `baseConfigSchema`
  (`layer/content.collections.ts`) and `BlogCopy` (`runtime/types.ts`); unset must render
  as before. Switches (not words) go in `BlogOptions` + `DEFAULTS` (`index.ts`).
- **New post field:** add it to `BlogPost` (`runtime/types.ts`), map it in each source
  (`content-source/sources/*`) and in `postInputSchema` (`core/post.mjs`), then use it in the pages.
- **New leak surface:** filter its rows through `findLivePost` / `queryLivePosts` /
  `hiddenPostPaths` (`server/utils/posts.ts`) or add a hook to `plugins/discovery.ts`, and add
  the URL to `playground/test/e2e/blog-liveness.e2e.spec.ts`.
- **New CLI command:** add it to the writer contract in `content-source/README.md`, each
  source's `writer.mjs`, the switch in `bin/foundry-blog.mjs`, and a tool in `core/mcp.mjs`;
  extend `playground/test/unit/blog-{cli,mcp}.test.ts`.

## Design Principles
- Fail closed — a bad `publishAt` is a draft, an unreadable post is hidden.
- The source is the record; `upsert` always saves a draft, publishing is a separate command.
- Scheduling is visibility, not secrecy (see the README).
