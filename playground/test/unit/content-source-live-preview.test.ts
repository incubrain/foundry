import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PostLivePreview from '../../../layer/modules/content-source/runtime/components/PostLivePreview.vue'

// Live preview with the real @payloadcms/live-preview-vue: the CMS admin frames the page and
// posts its unsaved form state; the page reads it back through the site's own endpoint.
const CMS = 'http://cms.test'
const post = (title: string) => ({ path: '/blog/x', title, publishAt: '2026-01-01T00:00:00Z', body: { type: 'minimark', value: [] } })
const calls: { url: string, body: unknown }[] = []
let answer: () => Response

const type = async (title: string) => {
  window.dispatchEvent(new MessageEvent('message', { origin: CMS, data: { type: 'payload-live-preview', collectionSlug: 'posts', data: { id: 7, title } } }))
  await vi.waitFor(() => expect(calls.length).toBeGreaterThan(0))
}

describe('post live preview', () => {
  beforeEach(() => {
    calls.length = 0
    vi.spyOn(window, 'postMessage').mockImplementation(() => {}) // the library's `ready`, sent to the CMS frame
    useState('foundry:live-preview-origin').value = CMS
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) })
      return answer()
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const mount = () => mountSuspended(PostLivePreview, {
    props: { initial: post('Saved') as never, token: { pid: '7', exp: '99', sig: 'abc' } },
    global: { stubs: { BlogPostView: { props: ['post'], template: '<h1>{{ post.title }}</h1>' } } },
  })

  it('reads the edit for the post the token names, and renders it', async () => {
    answer = () => Response.json(post('Edited'))
    const page = await mount()
    await type('Edited')
    expect(calls[0]!.url).toBe('/api/_foundry/content/live/posts/7?exp=99&sig=abc')
    expect(calls[0]!.body).toMatchObject({ data: { id: 7, title: 'Edited' } })
    await vi.waitFor(() => expect(page.text()).toContain('Edited'))
  })

  it('keeps the post when the read is refused', async () => {
    answer = () => Response.json({ error: true, statusCode: 403 }, { status: 403 })
    const page = await mount()
    await type('Edited')
    await new Promise(done => setTimeout(done, 250)) // longer than an accepted edit takes to show
    expect(page.text()).toContain('Saved')
  })
})
