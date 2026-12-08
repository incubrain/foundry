// @vitest-environment node
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain ESM module without types
import { createWriter } from '../../../layer/modules/content-source/sources/payload/writer.mjs'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any
type Call = { url: string, init: RequestInit }

const ENV = { FOUNDRY_CMS_URL: 'https://cms.test/', FOUNDRY_CMS_KEY: 'k3y' }
const STATE = { ok: true, slug: 'first-light', id: 7, tenant: 't', state: 'draft', live: false, version: 'v1:abc', publishedAt: null, scheduled: null, previewUrl: 'http://site/preview/posts/first-light?pid=7&exp=1&sig=x', previewExpiresAt: 'x' }

function fake(status: number, body: Json, calls: Call[] = []) {
  const fetch = async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
  }
  return { fetch, calls }
}

async function refusal(p: Promise<unknown>) {
  try {
    await p
  }
  catch (err: Json) {
    return { code: err.code, message: err.message, status: err.extra?.status }
  }
  throw new Error('expected a refusal')
}

describe('payload source writer', () => {
  it('sends a draft with the key and returns the post state with publishAt', async () => {
    const { fetch, calls } = fake(201, { ...STATE, created: true })
    const w = createWriter(ENV, { fetch })
    const out = await w.upsert({ slug: 'first-light', title: 'First light', body: '# hi', tags: ['a'] }, { baseVersion: 'v1:old' })
    expect(out).toMatchObject({ ok: true, state: 'draft', previewUrl: STATE.previewUrl, version: 'v1:abc', publishAt: null, created: true })
    expect(calls[0].url).toBe('https://cms.test/api/posts/writer/draft')
    expect(calls[0].init.method).toBe('POST')
    expect((calls[0].init.headers as Json).authorization).toBe('users API-Key k3y')
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ slug: 'first-light', title: 'First light', body: '# hi', tags: ['a'], baseVersion: 'v1:old' })
  })

  it('drops draft: true, refuses draft: false (publishing is its own call)', async () => {
    const { fetch, calls } = fake(200, STATE)
    const w = createWriter(ENV, { fetch })
    await w.upsert({ slug: 's', title: 't', body: 'b', draft: true })
    expect(JSON.parse(calls[0].init.body as string)).not.toHaveProperty('draft')
    expect(await refusal(w.upsert({ slug: 's', title: 't', body: 'b', draft: false }))).toMatchObject({ code: 'invalid' })
    expect(calls).toHaveLength(1)
  })

  it('publishes now, schedules at a time, and moves by scheduling again', async () => {
    const { fetch, calls } = fake(200, { ...STATE, state: 'scheduled', scheduled: { type: 'publish', at: '2026-12-20T09:00:00.000Z' } })
    const w = createWriter(ENV, { fetch })
    await w.publish('first-light')
    await w.schedule('first-light', '2026-12-20T09:00:00Z', { baseVersion: 'v1:abc' })
    expect(calls.map(c => c.url)).toEqual(['https://cms.test/api/posts/writer/publish', 'https://cms.test/api/posts/writer/publish'])
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ slug: 'first-light' })
    expect(JSON.parse(calls[1].init.body as string)).toEqual({ slug: 'first-light', at: '2026-12-20T09:00:00Z', baseVersion: 'v1:abc' })
    expect(await refusal(Promise.resolve().then(() => w.schedule('first-light', '')))).toMatchObject({ code: 'invalid' })
  })

  it('unpublishes and reads status (GET, slug in the query)', async () => {
    const { fetch, calls } = fake(200, STATE)
    const w = createWriter({ ...ENV, FOUNDRY_CMS_TENANT: 'drewmacgibbon' }, { fetch })
    await w.unpublish('first-light', { at: '2026-12-31T00:00:00Z' })
    await w.status('first-light')
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ slug: 'first-light', at: '2026-12-31T00:00:00Z', tenant: 'drewmacgibbon' })
    expect(calls[1].url).toBe('https://cms.test/api/posts/writer/status?slug=first-light&tenant=drewmacgibbon')
    expect(calls[1].init.method).toBe('GET')
    expect(calls[1].init.body).toBeUndefined()
  })

  it('lists the tenant\'s posts with publishAt, and get is status', async () => {
    const { fetch, calls } = fake(200, { ok: true, tenant: 't', posts: [{ ...STATE, publishedAt: '2026-12-20T09:00:00.000Z', previewUrl: undefined }] })
    const w = createWriter(ENV, { fetch })
    const out = await w.list()
    expect(calls[0].url).toBe('https://cms.test/api/posts/writer/list')
    expect(out.posts[0]).toMatchObject({ slug: 'first-light', publishAt: '2026-12-20T09:00:00.000Z' })
    await w.get('first-light')
    expect(calls[1].url).toBe('https://cms.test/api/posts/writer/status?slug=first-light')
  })

  it.each([
    [403, 'unauthorized', 'Forbidden: the agent key is draft-only'],
    [404, 'no-post', 'no post'],
    [409, 'record-dirty', 'edited in the CMS'],
    [400, 'invalid', 'bad slug'],
  ])('passes the CMS refusal %i %s through', async (status, code, message) => {
    const w = createWriter(ENV, fake(status, { ok: false, error: code, message }))
    expect(await refusal(w.publish('x'))).toEqual({ code, message, status })
  })

  it('maps 5xx, non-JSON and network failures to unreachable', async () => {
    expect(await refusal(createWriter(ENV, fake(502, '<html>bad gateway</html>')).status('x'))).toMatchObject({ code: 'unreachable', status: 502 })
    expect(await refusal(createWriter(ENV, fake(500, { message: 'boom' })).status('x'))).toMatchObject({ code: 'unreachable' })
    const down = createWriter(ENV, {
      fetch: async () => {
        throw new TypeError('fetch failed')
      },
    })
    expect(await refusal(down.status('x'))).toMatchObject({ code: 'unreachable', message: expect.stringContaining('fetch failed') })
  })

  it('refuses before any request when the environment is incomplete', async () => {
    const { fetch, calls } = fake(200, STATE)
    expect(await refusal(createWriter({ FOUNDRY_CMS_KEY: 'k' }, { fetch }).status('x'))).toMatchObject({ code: 'unreachable' })
    expect(await refusal(createWriter({ FOUNDRY_CMS_URL: 'https://cms.test' }, { fetch }).status('x'))).toMatchObject({ code: 'unauthorized' })
    expect(calls).toHaveLength(0)
  })

  it('never sends the key over plain http to another host', async () => {
    const { fetch, calls } = fake(200, STATE)
    expect(await refusal(createWriter({ FOUNDRY_CMS_URL: 'http://cms.example.com', FOUNDRY_CMS_KEY: 'k' }, { fetch }).status('x'))).toMatchObject({ code: 'invalid' })
    await createWriter({ FOUNDRY_CMS_URL: 'https://cms.example.com', FOUNDRY_CMS_KEY: 'k' }, { fetch }).status('x')
    await createWriter({ FOUNDRY_CMS_URL: 'http://127.0.0.1:3100', FOUNDRY_CMS_KEY: 'k' }, { fetch }).status('x')
    expect(calls).toHaveLength(2)
  })

  it('falls back to NUXT_PAYLOAD_URL for the address', async () => {
    const { fetch, calls } = fake(200, STATE)
    await createWriter({ NUXT_PAYLOAD_URL: 'https://read.test', FOUNDRY_CMS_KEY: 'k' }, { fetch }).status('x')
    expect(calls[0].url.startsWith('https://read.test/api/posts/writer/status')).toBe(true)
  })
})
