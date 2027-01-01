// The preview page's bridge, mounted: it answers its listed parent only, draws a draft
// through the same components as the live post, and reports what is pressed.
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PreviewPost from '../../../layer/modules/content-source/runtime/components/PreviewPost.vue'
import { htmlToMinimark } from '../../../layer/modules/content-source/runtime/server/html'

const PARENT = 'http://localhost:4317'
const post = { path: '/blog/x', title: 'X', publishAt: '2027-01-01T09:00:00Z', body: htmlToMinimark('<p>[One]. [Two].</p><p><a href="/away">[Link]</a></p>') }

const sent: { data: Record<string, unknown>, origin: string }[] = []
const parent = { postMessage: (data: Record<string, unknown>, origin: string) => sent.push({ data, origin }) }
let page: Awaited<ReturnType<typeof mountSuspended>> | undefined

async function frame(parents: string[], framed = true) {
  useRuntimeConfig().public.foundryContent = { previewParents: parents } as never
  vi.spyOn(window, 'parent', 'get').mockReturnValue(framed ? parent as never : window)
  page = await mountSuspended(PreviewPost, {
    attachTo: document.body,
    props: { post },
    global: { stubs: { BlogPostView: {
      props: ['post'],
      template: `<div><p data-byline>{{ post.revisedAt }} {{ post.revisions?.length }}</p><div class="prose">
        <p v-for="(n, i) in post.body.value" :key="i" :class="n[1].class"><a v-if="n[2][0] === 'a'" href="/away">{{ n[2][2] }}</a><template v-else>{{ n[2] }}</template></p></div></div>`,
    } } },
  })
}
const say = async (data: object, origin = PARENT) => {
  window.dispatchEvent(new MessageEvent('message', { origin, source: parent as never, data: { foundry: 'post-preview', v: 1, ...data } }))
  await flushPromises()
}
const types = () => sent.map(m => m.data.type)

describe('preview bridge', () => {
  afterEach(() => {
    page?.unmount()
    sent.length = 0
    vi.restoreAllMocks()
  })

  it('a parent of another origin gets no answer', async () => {
    await frame([PARENT])
    await say({ type: 'hello' }, 'http://localhost:4318')
    await say({ type: 'draft', changes: [{ after: '[Link]', text: '[no]' }] }, 'https://evil.test')
    expect(sent).toEqual([])
    expect(page!.text()).not.toContain('[no]')
    expect(document.documentElement.classList.contains('foundry-bridged')).toBe(false)
  })

  it.each([['not framed', [PARENT], false], ['no parents listed', [], true]] as const)('does nothing when %s', async (_, parents, framed) => {
    await frame([...parents], framed)
    await say({ type: 'hello' })
    expect(sent).toEqual([])
  })

  it('answers hello, draws a draft, takes it back, and reports a pressed sentence', async () => {
    await frame([PARENT])
    await say({ type: 'hello' })
    expect(sent[0]).toMatchObject({ origin: PARENT, data: { type: 'ready', slug: 'x', revisedAt: null, blocks: [{ kind: 'p', text: '[One]. [Two].' }, { kind: 'p', text: '[Link]' }] } })

    await say({ type: 'draft', changes: [{ after: '[One]. [Two].', text: '<i>[new]</i>' }, { after: '[gone]', text: 'x' }], revisedAt: '2027-02-01', note: '[n]', firstNote: '[f]' })
    expect(page!.text()).toContain('<i>[new]</i>')
    expect(page!.find('i').exists()).toBe(false)
    expect(page!.find('[data-byline]').text()).toBe('2027-02-01 2')
    expect(sent.find(m => m.data.type === 'drawn')!.data.missing).toEqual(['[gone]'])

    await say({ type: 'draft', changes: [], revisedAt: null, note: null, firstNote: null })
    expect(page!.text()).not.toContain('[new]')

    const link = page!.find('a').element as HTMLElement
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    link.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(sent.at(-1)!.data).toMatchObject({ type: 'picked', after: '[Link]', quote: '[Link]' })
    expect(types()).not.toContain(undefined)
  })
})
