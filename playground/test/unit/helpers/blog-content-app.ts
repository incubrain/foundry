import { createApp, createRouter, toWebHandler } from 'h3'

/**
 * The layer's blog-reachable content routes behind h3's own app + router (the
 * same pair Nitro builds), so a URL is decoded and matched exactly as in
 * production. Blog posts are the real fixture source over
 * test/fixtures/blog/content.fixture.json (aliased in vitest.config.ts). The Nuxt
 * Content DB for OTHER collections is fake: `@nuxt/content/server` is mocked with
 * `fakeContentServer` below, and the module-off tests read these rows from it, the
 * way a site with its own `blog` collection and no Foundry blog would.
 */
export const ROWS = [
  { path: '/blog/draft-post', stem: 'blog/draft-post', title: 'Draft Post', publishAt: '2026-01-01T09:00:00Z', draft: true, body: 'SECRET-DRAFT-MARKER' },
  { path: '/blog/live-post', stem: 'blog/live-post', title: 'Live Post', publishAt: '2026-01-01T09:00:00Z', draft: false, body: 'SECRET-LIVE-MARKER' },
  { path: '/blog/missing-publishat', stem: 'blog/missing-publishat', title: 'Missing PublishAt', publishAt: undefined, draft: false, body: 'SECRET-MISSING-MARKER' },
  { path: '/blog/quoted-live', stem: 'blog/quoted-live', title: 'Quoted Live', publishAt: '2026-02-01T09:00:00Z', draft: false, body: 'SECRET-QUOTEDLIVE-MARKER' },
  { path: '/blog/scheduled-post', stem: 'blog/scheduled-post', title: 'Scheduled Post', publishAt: '2999-01-01T09:00:00Z', draft: false, body: 'SECRET-SCHEDULED-MARKER' },
]
export const HIDDEN = /SECRET-(DRAFT|SCHEDULED|MISSING)-MARKER|Draft Post|Scheduled Post|Missing PublishAt/

type Row = (typeof ROWS)[number]
type Where = (row: Row) => boolean

/** Just enough of Nuxt Content's query builder for the handlers under test. */
function rows(collection: string, where: Where[]) {
  return (collection === 'blog' ? ROWS : []).filter(row => where.every(w => w(row)))
}
function notIn(field: string, op: string, value: unknown): Where {
  if (op !== 'NOT IN') throw new Error(`fake: unsupported ${op}`)
  return row => !(value as unknown[]).includes(row[field as keyof Row])
}

export const fakeContentServer = {
  queryCollection: (_event: unknown, collection: string) => {
    const where: Where[] = []
    const builder = {
      path: (path: string) => (where.push(row => row.path === path), builder),
      select: () => builder,
      where: (f: string, op: string, v: unknown) => (where.push(notIn(f, op, v)), builder),
      all: async () => rows(collection, where),
      first: async () => rows(collection, where)[0] ?? null,
    }
    return builder
  },
  queryCollectionItemSurroundings: (_event: unknown, collection: string, path: string) => {
    const where: Where[] = []
    const chain = {
      where: (f: string, op: string, v: unknown) => (where.push(notIn(f, op, v)), chain),
      then: (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) => {
        const list = rows(collection, where).sort((a, b) => a.stem.localeCompare(b.stem))
        const i = list.findIndex(row => row.path === path)
        return Promise.resolve(i < 0 ? [null, null] : [list[i - 1] ?? null, list[i + 1] ?? null]).then(ok, fail)
      },
    }
    return chain
  },
}

export async function blogContentApp() {
  const [page, surround, raw] = await Promise.all([
    import('@incubrain/foundry/server/api/_foundry/content/page.get'),
    import('@incubrain/foundry/server/api/_foundry/content/surround.get'),
    import('@incubrain/foundry/modules/blog/server/routes/raw.md.get'),
  ])
  const router = createRouter({ preemptive: true })
    .get('/api/_foundry/content/page', page.default)
    .get('/api/_foundry/content/surround', surround.default)
    .get('/raw/blog/**', raw.default)
  const handle = toWebHandler(createApp().use(router))
  return async (path: string) => {
    const res = await handle(new Request(`http://localhost${path}`))
    return { status: res.status, body: await res.text() }
  }
}
