# Blog Module

A blog whose posts **go live on their own**. Posts come from the **content source**
(`foundry.content.source`): Payload by default, a JSON fixture for local work, or a
source you plug in. A post has a `publishAt` time; the site decides whether it is live
**per request**, so a post with a future `publishAt` stays unlisted and 404 until that
moment: no rebuild, no cron. There is no Markdown post source.

Writes come from the `foundry-blog` bin (CLI + stdio MCP server), which writes through the
source's writer. The source interface is in
[`../content-source/README.md`](../content-source/README.md).

## Set up a new site's blog on Payload

1. `nuxt.config.ts`:

```ts
export default defineNuxtConfig({
  foundry: { blog: { enabled: true } }, // prefix: '/blog', title: 'Blog'
})
```

2. Environment (the CMS tenant for this site provides the values):

| Variable | Value |
|---|---|
| `NUXT_PAYLOAD_URL` | The CMS base URL |
| `NUXT_PAYLOAD_TENANT` | The tenant's slug |
| `NUXT_PAYLOAD_API_KEY` | The tenant's reader key |
| `NUXT_REVALIDATE_SECRET` | The tenant's secret. The CMS signs preview links and the publish hook with it |

3. In the CMS, set the tenant's `previewUrl` to `<site>/preview` and `revalidateUrl` to
   `<site>/api/cms/revalidate`. `foundry.content.preview` (default `'/preview'`) must match
   the `previewUrl` path.

## Local work without a CMS: the fixture source

```ts
export default defineNuxtConfig({
  foundry: { blog: { enabled: true }, content: { source: 'fixture' } },
})
```

Posts come from `content.fixture.json` in the site root (`foundry.content.fixture` renames it):

```json
{
  "posts": [
    {
      "slug": "hello",
      "title": "Hello",
      "description": "First post",
      "publishAt": "2026-10-20T09:00:00Z",
      "html": "<h1>Hello</h1><p>Body.</p>",
      "author": "Jane Doe",
      "tags": ["guide"],
      "image": { "src": "/hello.png", "alt": "Cover" },
      "draft": false
    }
  ]
}
```

Only `slug`, `title`, `publishAt` and `html` are required. `updatedAt` and `canonical` are
also read. The preview link for a fixture draft is `/preview/posts/<slug>?token=fixture-preview`.

## Another CMS

Add a folder with a `server.ts` that default-exports `defineContentSource({...})`, and set
`content: { source: './path/to/folder' }`. A `writer.mjs` next to it lets `foundry-blog`
write to that CMS. See the content-source README.

## Preview page

`<preview>/posts/<slug>` renders a draft. The source decides who may see it (Payload: a link
the CMS signs with the tenant secret; fixture: `?token=fixture-preview`). The page is
`noindex` and uncached, and its head (title, description, canonical, `og:*`, article meta)
equals the live post's, so the preview shows what will be shared. A post without a cover
image has no `og:image`. In the CMS admin's preview frame the page also shows unsaved edits.

## Options

| Option | Default | Description |
|---|---|---|
| `foundry.blog.enabled` | `false` | Register pages, endpoints, feed and guards |
| `foundry.blog.prefix` | `'/blog'` | URL prefix for the list and posts |
| `foundry.blog.title` | `'Blog'` | List page title and feed title; the `<h1>` unless `blog.heading` is set |
| `foundry.blog.readTime` | `false` | Show "N min read" on list cards and the post byline |
| `foundry.blog.postImage` | `false` | Render `image` as a 16:9 header image (max 1040px) between header and body |
| `foundry.blog.readingWidth` | unset (`max-w-3xl`) | Post body column width, any CSS length (e.g. `'680px'`) |
| `foundry.blog.typography` | `false` | Reading typography on the post body (19px / 1.75, paragraph rhythm, h2/h3) |

Every option above is opt-in: a site that sets none of them renders exactly as before.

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
  revisions:                           # above a revised post's history
    heading: How my view has changed
    intro: I come back to this and answer it again.
    first: Read the first version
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

## Posts answered again

A post with `revisedAt` shows `Updated <date>` in its byline (dates follow the site's
locale), and `dateModified` in its Article schema is that day. With two or more
`revisions` (`{ date, note }`, oldest first), the body is followed by the history, newest
first, and the first version (`firstVersion`) opens in place. The Payload source maps the
three fields from the CMS; the fixture source takes the same names (`firstVersion` as
HTML). A post without them renders as before.

**Read time** is computed by the source per post (`ceil(words / 230)`, at least 1).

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
| `draft` | the post is a draft, or `publishAt` missing/invalid | never |
| `scheduled` | `draft: false` and `publishAt` is in the future | never |
| `live` | `draft: false` and `publishAt <= now` | everywhere |

- `publishAt` is an ISO 8601 string; the CLI always writes UTC with a `Z`
  (`2026-10-20T09:00:00.000Z`). A date-only or offset-less value is read as UTC.
- Draft wins over everything. A bad `publishAt` fails **closed** (draft).
- "Now" is the request time: `isLive(post, new Date())` in JS
  (`core/post.mjs`). Never compare `publishAt` in SQL — mixed offsets do not sort as strings.
- Publishing in the CMS (or `foundry-blog publish`) is the publishing step; the schedule
  only controls *when* a published post appears. The CMS calls `/api/cms/revalidate` to
  clear the site's caches.
- `/blog`, `/blog/**` and `/raw/blog/**` are never prerendered (`routeRules` +
  `nitro.prerender.ignore`, so `crawlLinks` in CI cannot bake them either) and the pages
  send `Cache-Control: public, max-age=0, must-revalidate`. If a CDN sits in front, do
  not override that with a long TTL or go-live is delayed by it.
- It needs the server runtime. `nuxt generate` (fully static) cannot show a post that
  goes live after the build. If the build prerenders `/llms.txt` or `/sitemap.xml`
  (CI with `crawlLinks`), those two files are frozen at build time: they hide
  scheduled posts but also omit posts that go live later until the next deploy.

## `foundry-blog` bin

Installed as `foundry-blog` from `@incubrain/foundry` (`npx foundry-blog ...`). It writes
through the content source's writer (`--source`, else `FOUNDRY_CONTENT_SOURCE`, else
`payload`). stdout is **one JSON object**.

```bash
foundry-blog list
foundry-blog get <slug>
echo '{"title":"Hello","body":"# Hi"}' | foundry-blog upsert   # always saved as a draft
foundry-blog publish <slug>
foundry-blog schedule <slug> --at 2026-10-20T09:00:00Z
foundry-blog unpublish <slug> [--at <iso>]
foundry-blog mcp          # stdio MCP server
```

Payload writer environment:

| Variable | Value |
|---|---|
| `FOUNDRY_CMS_URL` | The CMS base URL; falls back to `NUXT_PAYLOAD_URL` |
| `FOUNDRY_CMS_KEY` | An **agent key** (drafts only) or a **publisher key** (also publish, schedule, unpublish) |

`upsert` never publishes; an agent key is enough to draft. `publish`, `schedule` and
`unpublish` need a publisher key. `--at` takes an ISO 8601 time; `schedule` publishes then.
Refusals print `{ok:false, error, message}` and exit **2**.

### MCP

`foundry-blog mcp` serves the same operations as tools over stdio. Project `.mcp.json`:

```json
{
  "mcpServers": {
    "foundry-blog": {
      "command": "npx",
      "args": ["foundry-blog", "mcp"],
      "env": { "FOUNDRY_CMS_URL": "https://cms.example.com", "FOUNDRY_CMS_KEY": "<agent key>" }
    }
  }
}
```

## Where hidden posts could leak

A source answers published posts only, and the blog filters liveness again per request in
JS (`isLive`). Every surface filters the **row** it is about to return, never the request
URL: Nitro routes many spellings of one path to the same handler.

| Surface | Handling |
|---|---|
| `/blog`, `/blog/<slug>`, `/blog/rss.xml` | filtered per request in JS |
| `/raw/blog/<slug>.md` | the blog's own route serves live posts only |
| `llms.txt` / `llms-full.txt` | `server/plugins/discovery.ts` lists live posts, linked to `/raw/blog/<slug>.md` |
| sitemap | live posts are added through the `sitemap:input` hook |
| `<preview>/posts/<slug>` | the source's token check; `noindex`, no-store |

Scheduling is a visibility rule, **not secrecy**: do not put an embargoed secret in a
scheduled post. `playground/test/e2e/blog-liveness.e2e.spec.ts` pins the URL spellings;
`playground/test/e2e/blog-preview-head.e2e.spec.ts` pins preview/live head parity.

The llms.txt / llms-full.txt filter registers its hooks on the first request.
`pnpm smoke:packed` checks it on a packed tarball.
