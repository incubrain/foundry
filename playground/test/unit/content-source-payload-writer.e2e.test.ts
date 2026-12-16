// @vitest-environment node
// End to end against a LOCAL payload-cms (writer API v1, payload-cms docs/writer-api.md).
// Skipped unless FOUNDRY_CMS_E2E_URL is set. Needs, from that CMS's throwaway seed:
//   FOUNDRY_CMS_E2E_AGENT_KEY (draft-only), FOUNDRY_CMS_E2E_PUBLISHER_KEY (same tenant),
//   FOUNDRY_CMS_E2E_CRON (its CRON_SECRET, to run due jobs instead of waiting for autoRun).
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain ESM module without types
import { createWriter } from '../../../layer/modules/content-source/sources/payload/writer.mjs'

const URL_ = process.env.FOUNDRY_CMS_E2E_URL
const env = (key?: string) => ({ FOUNDRY_CMS_URL: URL_, FOUNDRY_CMS_KEY: key })
const slug = `foundry-e2e-${Date.now().toString(36)}`

async function code(p: Promise<unknown>) {
  try {
    await p
    return 'ok'
  }
  catch (err) {
    return (err as { code?: string }).code
  }
}

describe.skipIf(!URL_)('payload writer against a local CMS', () => {
  const agent = createWriter(env(process.env.FOUNDRY_CMS_E2E_AGENT_KEY))
  const publisher = createWriter(env(process.env.FOUNDRY_CMS_E2E_PUBLISHER_KEY))

  it('draft -> preview link -> schedule -> live -> unpublish', async () => {
    const first = await agent.upsert({ slug, title: 'Foundry e2e', body: 'Hello **world**.\n\n## Part two\n\nMore.', tags: ['e2e'], author: 'Foundry', source: `foundry:e2e/${slug}` })
    expect(first).toMatchObject({ ok: true, slug, state: 'draft', live: false, created: true })
    expect(first.previewUrl).toMatch(new RegExp(`/posts/${slug}\\?pid=${first.id}&exp=\\d+&sig=[0-9a-f]{64}$`))

    const second = await agent.upsert({ slug, title: 'Foundry e2e, take two', body: 'Hello again.' }, { baseVersion: first.version })
    expect(second).toMatchObject({ id: first.id, created: false })
    expect(second.version).not.toBe(first.version)

    expect(await code(agent.upsert({ slug, title: 'x', body: 'y' }, { baseVersion: first.version }))).toBe('record-dirty')
    expect(await code(agent.publish(slug))).toBe('unauthorized')
    expect(await code(agent.schedule(slug, new Date(Date.now() + 60_000).toISOString()))).toBe('unauthorized')

    const at = new Date(Date.now() + 8_000).toISOString()
    const scheduled = await publisher.schedule(slug, new Date(Date.now() + 3_600_000).toISOString(), { baseVersion: second.version })
    expect(scheduled).toMatchObject({ state: 'scheduled', live: false })
    const moved = await publisher.schedule(slug, at)
    expect(moved.scheduled).toEqual({ type: 'publish', at })

    await new Promise(ok => setTimeout(ok, new Date(at).getTime() - Date.now() + 1500))
    const run = await fetch(`${URL_}/api/payload-jobs/run`, { headers: { authorization: `Bearer ${process.env.FOUNDRY_CMS_E2E_CRON}` } })
    expect(run.ok).toBe(true)
    const live = await agent.status(slug)
    expect(live).toMatchObject({ state: 'published', live: true, scheduled: null, version: second.version })
    const site = await (await fetch(`${URL_}/api/posts?where[slug][equals]=${slug}&depth=0`)).json()
    expect(site.docs.map((d: { title: string }) => d.title)).toEqual(['Foundry e2e, take two'])

    const listed = await agent.list()
    expect(listed.posts.find((p: { slug: string }) => p.slug === slug)).toMatchObject({ state: 'published', live: true, publishAt: live.publishedAt })
    expect(listed.posts[0]).not.toHaveProperty('previewUrl')

    const down = await publisher.unpublish(slug)
    expect(down).toMatchObject({ state: 'draft', live: false })
    expect(await code(publisher.status(`${slug}-missing`))).toBe('no-post')
  }, 60_000)
})
