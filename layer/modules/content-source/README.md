# Content Source

Where Foundry reads its content from. The blog reads posts from the active source; the
source also owns the secret preview pages, live preview and the CMS publish hook.

## Site options (`nuxt.config.ts`, `foundry.content`)

| Option | Default | Meaning |
|---|---|---|
| `source` | `'payload'` | `'payload'` (built in), `'fixture'` (built in, no CMS), or a folder path relative to the site root |
| `fixture` | `'content.fixture.json'` | The fixture source's data file |
| `pages` | `false` | Serve pages from the source (the Markdown pages collection stays for now) |
| `preview` | `'/preview'` | Base of the preview pages. Must equal the CMS tenant's `previewUrl` path |
| `previewParents` | `[]` (off) | Exact origins that may frame a post preview and talk to it (below) |

## A source is a folder

```
<folder>/server.ts   default export defineContentSource({...})   Nitro, read side
<folder>/writer.mjs  export createWriter(env)                    foundry-blog, write side (optional)
```

Foundry aliases `#foundry/content-source` to `<folder>/server`.

```ts
interface ContentSource {
  name: string
  listPosts(event): Promise<BlogPostSummary[]>              // published posts
  getPost(event, slug): Promise<BlogPost | null>            // one published post
  previewPost?(event, slug, query): Promise<BlogPost | null> // a draft; throw 403 if the token is refused
  livePost?(event, id, query, body): Promise<BlogPost>      // CMS admin frame: form state -> post
  getPage?/listPages?/previewPage?                          // pages, when foundry.content.pages is on
  revalidate?(event): Promise<{ revalidated: boolean, keys: string[], reason?: string }>
}
```

`BlogPost.body` is minimark (`{ type: 'minimark', value }`), as Nuxt Content stores it.
`runtime/server/html.ts` converts rich-text HTML to it. Foundry filters by `publishAt`
and sorts, so a source returns published posts in any order. Types: `runtime/types.ts`.

## Page blocks

The block tables (`BLOCK_COMPONENTS`, the slot and rename tables in `runtime/server/blocks.ts`) are the CMS page-block contract (payload-cms `docs/contract.md` section 5) and change only with it.

A CMS page is untrusted input. A block renders only as a `BLOCK_COMPONENTS` component, `NuxtImg`, or a site component under `components/content/` (listed to Nitro as `#foundry/content-components`); any other block is dropped with a `console.warn`. Prop keys starting with `v-` or `on` (also after a `:`), `style`, `innerHTML` and `textContent` are dropped. `href`, `src`, `to` and `url` must start with `http(s):`, `/`, `#`, `mailto:` or `tel:`. Rich text (`runtime/server/html.ts`) drops `script`, `style`, `iframe`, `object`, `embed`, `form`, `input`, `link`, `meta` and `base` elements, `on*`, `style` and `srcdoc` attributes, and `href`/`src` failing the same URL rule. One helper holds the rules: `runtime/server/safe.ts`.

## Built-in sources

- **payload**: reads the CMS REST API. Env: `NUXT_PAYLOAD_URL`, `NUXT_PAYLOAD_TENANT`,
  `NUXT_PAYLOAD_API_KEY` (tenant reader key), `NUXT_REVALIDATE_SECRET` (the tenant secret,
  which signs preview links and the publish hook), optional `NUXT_PAYLOAD_LIVE_PREVIEW_URL`.
  Preview links carry `pid, exp, sig`. Live preview streams unsaved edits into the page.
- **fixture**: posts from `content.fixture.json` (see the blog README). Preview token:
  `?token=fixture-preview`.

## Writer

`createWriter(env)` returns the operations `foundry-blog` calls: list, get, upsert (always a
draft), publish, schedule, unpublish. The payload writer reads `FOUNDRY_CMS_URL` (falls back
to `NUXT_PAYLOAD_URL`) and `FOUNDRY_CMS_KEY` (agent key: drafts; publisher key: publish).
Failures throw `BlogError` from `blog/core/errors.mjs`.

## Preview bridge

An app that frames `<preview>/posts/:slug` (an editor of its own) can talk to the page
with `postMessage`, when its origin is in `previewParents`. Every message is
`{ foundry: 'post-preview', v: 1, type, … }`. The page answers only the window that
frames it, at a listed origin.

| Parent sends | Page does |
|---|---|
| `hello` (repeat until `ready`) | `ready { slug, title, description, publishAt, revisedAt, blocks: [{ kind, text }] }` |
| `show { after, quote? }` | Scrolls to the block whose whole text is `after` and marks the quote (or block); `after: null` clears |
| `draft { changes, revisedAt, note, firstNote }` | Draws the post as the CMS's `revise` would leave it, from the saved post each time; answers `drawn { missing }` |

The page also sends `picked { after, quote }` (a sentence pressed or a selection inside one
block) and `at { heading }` (the `h2` in view, null in the opening). Links open nothing
once the parent has said `hello`. `draft` changes the post's data, not the DOM, so the same
components draw it; words go in as text. A list's text is its items joined by a space.

## Routes Foundry adds

- `GET <preview>/posts/:slug?<token>`: the draft page. `noindex`, no-store, and a head equal to the live post's.
- `GET /api/_foundry/content/preview?collection=posts&slug=...&<token>`
- `POST /api/_foundry/content/live/:collection/:id?exp&sig`: live preview
- `POST /api/cms/revalidate`: the CMS publish hook. It clears the post or page and its lists, and
  any read a site caches itself for another collection of the tenant: use
  `defineCachedFunction(fn, { name: 'cms', getKey })` with a key of `<collection>__list__<hash>`, or
  `<collection>__s_<slug>__<hash>` (other characters in the slug become `_`) for one document
