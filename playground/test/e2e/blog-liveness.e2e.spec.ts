// Draft and scheduled blog posts stay unreadable over HTTP
// (product-validator-m0s.35, product-validator-m0s.36).
//
// A PRODUCTION build of test/fixtures/blog: Nitro's routing, the prerender
// output and the cold-boot dump import only exist in a real build. Every URL
// in BYPASSES returned a hidden post's body on 0.11.0 (audit LIVE-1, LIVE-2).
//
// This spec also pins the Nitro 2 internal the content guard leans on
// (`req.__unenv__` carrying the parent `event.context`, see
// layer/modules/blog/server/middleware/content-guard.ts): if an upgrade breaks
// it, the outside requests stay 404 but the SSR checks below go red.

import { existsSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { beforeAll, describe, expect, it } from 'vitest'
import { setup, startServer, url, useTestContext } from '@nuxt/test-utils/e2e'

await setup({
  rootDir: fileURLToPath(new URL('../fixtures/blog', import.meta.url)),
  build: true,
  server: false,
  browser: false,
  dev: false,
  setupTimeout: 300_000,
})

let output = ''
beforeAll(async () => {
  output = useTestContext().nuxt!.options.nitro.output!.dir!
  // Cold boot: no content DB yet, so the first blog query imports the dump
  // through the very in-process fetch the guard has to let through.
  rmSync(join(output, 'server/contents.sqlite'), { force: true })
  await startServer()
})

const HIDDEN = /SECRET-(SCHEDULED|DRAFT|BADDATE)-MARKER/

/** Sends the path byte-for-byte (no URL normalising), like `curl --path-as-is`. */
function send(method: string, path: string, body?: string): Promise<{ status: number, text: string }> {
  const { hostname, port } = new URL(url('/'))
  return new Promise((resolve, reject) => {
    const headers = body ? { 'content-type': 'application/json' } : {}
    request({ host: hostname, port, method, path, headers }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', c => chunks.push(c)).on('end', () => {
        const text = Buffer.concat(chunks).toString()
        // The SQL dump is base64 gzip: read what it would decode to as well.
        const dump = text.startsWith('H4sI') ? gunzipSync(Buffer.from(text, 'base64')).toString() : ''
        resolve({ status: res.statusCode!, text: text + dump })
      })
    }).on('error', reject).end(body)
  })
}

describe('blog liveness: live posts still render (cold DB, in-process content fetch)', () => {
  it('renders a live post by SSR on a cold boot', async () => {
    const res = await send('GET', '/blog/live-post')
    expect(res.status).toBe(200)
    expect(res.text).toContain('SECRET-LIVE-MARKER')
  })

  it('lists, feeds, maps and links live posts only', async () => {
    for (const path of ['/blog', '/blog/rss.xml', '/sitemap.xml', '/llms.txt']) {
      const res = await send('GET', path)
      expect(res.status, path).toBe(200)
      expect(res.text, path).toMatch(/Live Post|\/blog\/live-post/)
      expect(res.text, path).not.toMatch(/scheduled-post|draft-post|bad-date-post/)
    }
    expect((await send('GET', '/llms.txt')).text).toContain('/raw/blog/live-post.md')
  })

  it('serves a live post as raw markdown', async () => {
    const res = await send('GET', '/raw/blog/live-post.md')
    expect(res.status).toBe(200)
    expect(res.text).toMatch(/^# Live Post\n[\s\S]*SECRET-LIVE-MARKER/)
  })

  it('keeps the blog SQL dump out of the prerender output', () => {
    expect(existsSync(join(output, 'public/__nuxt_content/pages/sql_dump.txt'))).toBe(true)
    expect(existsSync(join(output, 'public/__nuxt_content/blog/sql_dump.txt'))).toBe(false)
  })
})

const PAGE = 'collection=blog&path=/blog/scheduled-post'
const SURROUND = 'collection=blog&path=/blog/live-post&fields=title,draft,body'
const SQL = JSON.stringify({ sql: 'SELECT * FROM _content_blog ORDER BY stem ASC' })

const BYPASSES: [string, string, string?][] = [
  ['GET', `/api/_foundry/content/page?${PAGE}`],
  ['GET', `/api/_foundry/content/page/?${PAGE}`],
  ['GET', `/api/_foundry/content/%70age?${PAGE}`],
  ['GET', `/api/_foundry/content/surround?${SURROUND}`],
  ['GET', `/api/_foundry/content/surround/?${SURROUND}`],
  ['GET', `/api/_foundry/content/%73urround?${SURROUND}`],
  ['GET', '/api/_foundry/content/surround?collection=blog&path=/blog/draft-post&fields=body'],
  ['GET', '/raw/blog/scheduled-post.md'],
  ['GET', '/raw/blog/scheduled-post.md/'],
  ['GET', '/raw/blog/scheduled-post%2Emd'],
  ['GET', '/%72aw/blog/scheduled-post.md'],
  ['GET', '/raw/%62log/scheduled-post.md'],
  ['GET', '/raw/blog/scheduled-post/index.md'],
  ['GET', '/raw//blog/draft-post.md'],
  ['GET', '/__nuxt_content/blog/sql_dump.txt'],
  ['GET', '/__nuxt_content/blog/sql_dump.txt/'],
  ['GET', '/__nuxt_content/%62log/sql_dump.txt'],
  ['GET', '/__nuxt_content//blog/sql_dump.txt'],
  ['GET', '/__nuxt_content/Blog/sql_dump.txt'],
  ['POST', '/__nuxt_content/blog/query', SQL],
  ['POST', '/__nuxt_content/blog/query/', SQL],
  ['POST', '/__nuxt_content/%62log/query', SQL],
  ['POST', '/__nuxt_content/BLOG/query', SQL],
]

describe('blog liveness: no URL spelling returns a hidden post', () => {
  it.each(BYPASSES)('%s %s', async (method, path, body) => {
    const res = await send(method, path, body)
    expect(res.text).not.toMatch(HIDDEN)
    if (path.includes('__nuxt_content')) expect(res.status).toBe(404)
  })
})
