# Blog Module

A git-based blog whose posts **go live on their own**. A post is a markdown file with a
`publishAt` time; the site decides whether it is live **per request**, so a post committed
with a future `publishAt` stays unlisted and 404 until that moment — no rebuild, no cron.

Writes come from the `foundry-blog` bin (CLI + stdio MCP server) that a producer shells
inside the site repo. It writes the file and commits it; your normal deploy does the rest.

## Consumer setup

1. Declare a `blog` page collection with the shared schema (`content.config.ts`):

```ts
import { defineContentConfig, defineCollection } from '@nuxt/content'
import { baseBlogSchema } from '@incubrain/foundry/schemas'

export default defineContentConfig({
  collections: {
    blog: defineCollection({
      type: 'page',
      source: { include: 'blog/**/*.md', prefix: '/blog' },
      schema: baseBlogSchema,
    }),
  },
})
```

2. Enable the module (`nuxt.config.ts`):

```ts
export default defineNuxtConfig({
  foundry: { blog: { enabled: true } }, // prefix: '/blog', title: 'Blog'
})
```

You get `/blog` (live posts, newest first), `/blog/<slug>`, and `/blog/rss.xml`. The
collection name must be `blog`, and its `prefix` must equal `foundry.blog.prefix`.

| Option | Default | Description |
|---|---|---|
| `foundry.blog.enabled` | `false` | Register pages, endpoints, feed and guards |
| `foundry.blog.prefix` | `'/blog'` | URL prefix for the list and posts |
| `foundry.blog.title` | `'Blog'` | List page title and feed title; the `<h1>` unless `blog.heading` is set |
| `foundry.blog.readTime` | `false` | Show "N min read" on list cards and the post byline |
| `foundry.blog.postImage` | `false` | Render `image` as a 16:9 header image (max 1040px) between header and body |
| `foundry.blog.readingWidth` | unset (`max-w-3xl`) | Post body column width, any CSS length (e.g. `'680px'`) |
| `foundry.blog.typography` | `false` | Reading typography on the post body (19px / 1.75, paragraph rhythm, h2/h3) |

Every option below is opt-in: a site that sets none of them renders exactly as before.

## Page copy and labels (`content/config/site.yml`)

The words on the blog pages are content, not config. Put them under `blog:` in the
`config` collection's `site.yml` (part of `baseConfigSchema`; every key is optional):

```yaml
blog:
  eyebrow: Writing                     # small line above the /blog <h1>
  heading: What I see coming.          # the /blog <h1> (default: foundry.blog.title)
  description: Essays and guides.      # under the <h1>; also the page's meta description
  empty: Nothing here yet.             # shown when no post (of the picked type) is live
  types:                               # post tag → label: renders the type filter on /blog
    opinion: Opinion
    guide: Workflow guides
  pillars:                             # post tag → label
    ai-founder: The AI founder
  allLabel: All                        # the filter's first button (default 'All')
  filterLabel: Filter posts by type    # the filter group's aria-label (default shown)
  author:                              # turns on the post byline
    name: Jane Doe
    avatar: /images/jane.jpg           # shown on posts by this author
```

What each key drives:

- **Type filter** (`types`): `aria-pressed` toggle buttons above the list. A post's type is
  its first tag that `types` labels.
- **Card meta**: with `types`/`pillars` labels or `readTime`, a card's date line becomes
  `Type · Pillar · 5 November 2026 · 4 min read` (dates follow Nuxt UI's locale).
- **Post eyebrow**: with a type or pillar label, the post headline reads `Type · Pillar` and
  links back to the list; the date moves into the byline.
- **Byline**: `[avatar] Name · date · N min read` under the post description, when
  `author` is set, a label eyebrow took the date's place, or `readTime` is on. The name is
  the post's `author`, else `blog.author.name`.

**Read time** is computed once per post at build (`ceil(words / 230)`, at least 1) and
stored as `readTime`; a post that sets `readTime` in frontmatter keeps its own value.

## Extension points

Two empty components a site overrides by defining a component with the same name (any
app or layer component outranks the module's):

| Component | Props | Rendered |
|---|---|---|
| `BlogPostAfter` | `post` | After every post body, full width — e.g. a footer every post ends with |
| `BlogIndexAfter` | `posts` | After the list — e.g. "Subscribe by RSS" |

```vue
<!-- app/components/BlogPostAfter.vue -->
<script setup lang="ts">
import type { BlogPost } from '@incubrain/foundry/modules/blog/index'
defineProps<{ post: BlogPost }>()
</script>

<template>
  <p class="mx-auto max-w-170">Thanks for reading.</p>
</template>
```

Each page's root carries `data-foundry-blog="index"` or `"post"`, so a site can scope
theming (`in-data-[foundry-blog=post]:…`) instead of telling the pages apart by markup.
The reading typography reads `--foundry-reading-size`, `--foundry-reading-leading`,
`--foundry-reading-gap` and `--foundry-reading-color`.

## Scheduling semantics

| State | When | Visible? |
|---|---|---|
| `draft` | `draft: true`, or `publishAt` missing/invalid | never |
| `scheduled` | `draft: false` and `publishAt` is in the future | never |
| `live` | `draft: false` and `publishAt <= now` | everywhere |

- `publishAt` is an ISO 8601 string; the CLI always writes UTC with a `Z`
  (`2026-10-20T09:00:00.000Z`). A date-only or offset-less value is read as UTC.
- Draft wins over everything. A bad `publishAt` fails **closed** (draft).
- "Now" is the request time: `isLive(post, new Date())` in JS
  (`core/post.mjs`). Never compare `publishAt` in SQL — mixed offsets do not sort as strings.
- The post file must be **deployed** before it can go live. Committing is the publishing
  step; the schedule only controls *when* an already-deployed post appears.
- `/blog`, `/blog/**` and `/raw/blog/**` are never prerendered (`routeRules` +
  `nitro.prerender.ignore`, so `crawlLinks` in CI cannot bake them either) and the pages
  send `Cache-Control: public, max-age=0, must-revalidate`. If a CDN sits in front, do
  not override that with a long TTL or go-live is delayed by it.
- It needs the server runtime. `nuxt generate` (fully static) cannot show a post that
  goes live after the build. If the build prerenders `/llms.txt` or `/sitemap.xml`
  (CI with `crawlLinks`), those two files are frozen at build time: they hide
  scheduled posts but also omit posts that go live later until the next deploy.

## `foundry-blog` bin

Installed as `foundry-blog` from `@incubrain/foundry` (`npx foundry-blog …`). Plain ESM,
no TypeScript. stdout is **one JSON object**.

```bash
foundry-blog list
foundry-blog get <slug>
echo '{"title":"Hello","body":"# Hi","publishAt":"2026-10-20T09:00:00Z"}' | foundry-blog upsert
foundry-blog schedule <slug> --at 2026-10-20T09:00:00Z
foundry-blog unpublish <slug>
foundry-blog mcp          # stdio MCP server
```

Flags: `--root <site repo>` (default cwd), `--dir <content dir>` (default `content/blog`),
`--branch <name>` (refuse unless HEAD is that branch), `--no-commit`, `--push` (push the
current branch to its upstream after the commit; off by default),
`--author "Name <email>"` (passed to `git commit --author`).

`upsert` input: `{slug?, title, description?, body, publishAt?, draft?, canonical?, author?, tags?, image?, source?}`.
`slug` defaults to a slug of the title (a non-Latin title needs an explicit `slug`).
`publishAt` defaults to **now on create**; on update, absent fields keep their stored
value and `null` clears one. Identical content is `changed: false` with no commit.
Output: `{ok, slug, path, state, publishAt, commit, pushed, changed}`; commits only that
path with `blog: <created|updated> <slug> (<state>, <publishAt>)`.

Refusals print `{ok:false, error, message}` and exit **2**: `invalid`, `no-post`,
`not-a-repo`, `record-dirty` (the target file has uncommitted changes), `wrong-branch`,
`commit-failed` (a hook or git identity rejected it; the write is rolled back),
`push-failed` (the commit is kept; its sha is in the payload).

### MCP

`foundry-blog mcp --root <site repo>` serves `list_posts`, `get_post`, `upsert_post`,
`schedule_post`, `unpublish_post` over stdio, calling the same functions. The flags above
set the defaults for every tool call. Project `.mcp.json`:

```json
{
  "mcpServers": {
    "foundry-blog": {
      "command": "npx",
      "args": ["foundry-blog", "mcp", "--root", ".", "--branch", "main"]
    }
  }
}
```

## Leaks closed

A scheduled post is in the repo and in the built content DB, so every surface that can read
the DB needs a liveness filter. Each one filters the **row** it is about to return, never the
request URL: Nitro routes many spellings of one path (percent-encoded, trailing slash,
`/index`) to the same handler, so a URL pattern always misses one.

| Surface | Handling |
|---|---|
| `/blog`, `/blog/<slug>`, `/blog/rss.xml` | filtered per request in JS |
| `/raw/blog/<slug>.md` | the blog's own route (`server/routes/raw.md.get.ts`) serves live posts only; `blog` is in `llms.contentRawMarkdown.excludeCollections`, so Nuxt Content's raw route never sees the collection |
| `/api/_foundry/content/page\|surround?collection=blog` | the handlers filter rows: a hidden post answers like a missing one, and `surround` drops hidden posts before picking neighbours |
| `/__nuxt_content/blog/sql_dump.txt`, `/__nuxt_content/blog/query` | `server/middleware/content-guard.ts` returns 404 to every outside request, and the dump is never prerendered into `.output/public` |
| `llms.txt` / `llms-full.txt` (auto-sections from page collections) | `server/plugins/discovery.ts` drops hidden posts' links and bodies, and links live posts to `/raw/blog/<slug>.md` |
| sitemap | live posts are added through the `sitemap:input` hook; scheduled ones never are |
| `markdown-rewrite` (`.md`, `Accept: text/markdown`) | queries the `pages` collection only, and steps aside for the blog prefix |
| MCP `list-pages` / `get-page` | `pages` collection only |

**How the content guard tells SSR from a visitor.** Server-side `queryCollection(event, 'blog')`
reaches the dump and query endpoints through an in-process `event.$fetch`; the browser never
needs them (blog pages read `/api/_foundry/blog/*`). The middleware marks every request it sees
and lets a `/__nuxt_content/blog/*` request through only when its parent request carries the
mark. That relies on a Nitro 2 internal (the local fetch passes the parent's `event.context` as
`req.__unenv__`), so it fails closed: if an upgrade breaks it, blog pages stop rendering and
nothing leaks. `playground/test/e2e/blog-liveness.e2e.spec.ts` pins both halves, along with
every bypass URL from the 0.11.0 audit.

**Still open.** A page that queries the blog collection in the browser (`queryCollection('blog')`,
or `appConfig.content.searchable` including `blog`) gets a 404 instead of data. On the
Cloudflare preset Nuxt Content ships each dump as a static asset, which no middleware can
guard. Scheduling is a visibility rule, **not secrecy**: do not put an embargoed secret in a
scheduled post; keep it on an unmerged branch until it should be public.

The llms.txt / llms-full.txt filter registers its hooks on the first request, so they run
after Nuxt Content's whatever order Nitro registers plugins in (an installed package
differs from the workspace). `pnpm smoke:packed` checks it on a packed tarball.
