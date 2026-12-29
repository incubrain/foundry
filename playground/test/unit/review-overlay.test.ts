import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import Composer from '@incubrain/foundry/modules/review/runtime/overlay/Composer.vue'
import ReviewRoot from '@incubrain/foundry/modules/review/runtime/overlay/ReviewRoot.vue'
import type { ReviewApi } from '@incubrain/foundry/modules/review/runtime/overlay/api'
import type { Change, Row, Thread } from '@incubrain/foundry/modules/review/runtime/overlay/types'

const api = vi.hoisted(() => ({ current: {} as Record<string, ReturnType<typeof vi.fn>> }))
vi.mock('@incubrain/foundry/modules/review/runtime/overlay/api', () => ({ makeApi: () => api.current }))

const row = (over: Partial<Row>): Row => ({ id: 'c1', parent: null, ref: `site:x${location.pathname}`, text: 'Make this bigger', status: 'open', anchor: null, at: '', author: { role: 'owner', id: 'operator' }, ...over })
const thread = (id: string, over: Partial<Row> = {}, reply?: string): Thread => ({ root: row({ id, ...over }), replies: reply ? [row({ id: `${id}-r`, parent: id, text: reply, author: { role: 'agent', id: 'a' } })] : [] })
const fixed = (id: string, text: string, reply?: string) => thread(id, { text, status: 'resolved', done_in: `fix:${id}aaaaaaa` }, reply)
const change = (id: string, title: string): Change => ({ id, title, detail: '', files: ['app/assets/book.css'], at: '' })

let threads: Thread[] = []
let changes: Change[] | null = []
let wrapper: ReturnType<typeof mount> | undefined
const set = (id: string, over: Partial<Row>) => (threads = threads.map(t => (t.root.id === id ? { ...t, root: { ...t.root, ...over } } : t)))

beforeEach(() => {
  sessionStorage.clear()
  threads = []
  changes = []
  api.current = {
    threads: vi.fn(async () => threads),
    changes: vi.fn(async () => changes),
    state: vi.fn(async () => {
      const open = threads.filter(t => t.root.status !== 'resolved').length
      return { sitting: 'verify', open, to_check: 0, unsent: open }
    }),
    verify: vi.fn(async (id: string, verdict: string) => {
      set(id, verdict === 'ok' ? { done_in: 'verified:x' } : { status: 'answered' })
      return true
    }),
    add: vi.fn(async (c: { text: string }) => {
      threads = [...threads, thread('new', { text: c.text })]
      return threads.at(-1)!.root
    }),
    edit: vi.fn(async () => true),
    remove: vi.fn(async (id: string) => {
      threads = threads.filter(t => t.root.id !== id)
      return true
    }),
    reply: vi.fn(async () => true),
    reviewLogs: vi.fn(async () => 0),
    end: vi.fn(async () => ({ ok: true, threads: 1, closed: true })),
  }
  vi.stubGlobal('parent', { postMessage: vi.fn() })
})
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
})

async function open(since: string | null = null) {
  const host = document.createElement('div')
  wrapper = mount(ReviewRoot, { props: { ctx: { token: 'rv_a', origin: 'http://localhost:4317', since, nuxtApp: { hook: () => {} } }, host } })
  await flushPromises()
  await flushPromises()
  return wrapper
}
const labels = () => wrapper!.findAll('button').map(b => b.text())
const press = async (label: string) => {
  const hit = wrapper!.findAll('button').find(b => b.text() === label)
  expect(hit, `${label} among ${labels().join(' | ')}`).toBeDefined()
  await hit!.trigger('click')
  await flushPromises()
}
const key = async (name: string) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: name, cancelable: true }))
  await flushPromises()
}
const card = () => wrapper!.find('.tour')

describe('the walk', () => {
  it('starts by itself at the first fix to check, and says what was asked and what changed', async () => {
    threads = [fixed('c1', 'Make this bigger', 'The heading is 48 px')]
    await open()
    expect(card().text()).toContain('1 of 1')
    expect(card().text()).toMatch(/You asked\s*Make this bigger\s*What changed\s*The heading is 48 px/)
    expect(labels()).toEqual(expect.arrayContaining(['Back', 'Iterate', 'Looks right']))
    expect(wrapper!.text()).not.toMatch(/Reload|Reopen/)
  })

  it('takes the comments first, then the work nobody asked for; each answer moves on, and the end counts them', async () => {
    threads = [fixed('c1', 'One'), fixed('c2', 'Two')]
    changes = [change('d1', 'Footer links work')]
    await open('abc1234')
    await press('Looks right')
    expect(api.current.verify).toHaveBeenCalledWith('c1', 'ok')
    expect(card().text()).toContain('2 of 3')
    await press('Iterate')
    expect(card().find('textarea').attributes('placeholder')).toBe('What should change?')
    expect(wrapper!.findAll('button').find(b => b.text() === 'Send')!.attributes('disabled')).toBeDefined()
    await card().find('textarea').setValue('smaller')
    await press('Send')
    expect(api.current.verify).toHaveBeenCalledWith('c2', 'reopen', 'smaller')
    expect(card().text()).toContain('Footer links work')
    expect(card().text()).toContain('This one has no single place on the page')
    expect(card().text()).not.toContain('You asked')
    await press('Looks right')
    expect(card().text()).toContain('That was everything')
    expect(card().text()).toContain('2 look right, 1 to iterate')
    expect(api.current.end).not.toHaveBeenCalled()
    await press('Finish review')
    expect(api.current.end).toHaveBeenCalledOnce()
    expect(window.parent.postMessage).toHaveBeenCalledWith({ type: 'polaris-review:finished' }, '*')
  })

  it('an Iterate on a change is a comment that names the change; taking it back removes that comment', async () => {
    changes = [change('0123456789abcdef', 'Footer links work')]
    await open('abc1234')
    await press('Iterate')
    await card().find('textarea').setValue('open in a new tab')
    await press('Send')
    expect(api.current.add).toHaveBeenCalledWith(expect.objectContaining({ text: 'open in a new tab\n\nThis is about the change: Footer links work (commit 0123456789ab)', anchor: null }))
    expect(card().text()).toContain('1 to iterate')
    expect(card().text()).not.toContain('new comment')
    await press('Back')
    expect(card().text()).toContain('open in a new tab')
    await press('Looks right')
    expect(api.current.remove).toHaveBeenCalledWith('new')
    expect(card().text()).toContain('1 looks right')
  })

  it('leaving keeps the place, the pill brings it back, and so does a new load', async () => {
    threads = [fixed('c1', 'One'), fixed('c2', 'Two')]
    await open()
    await key('Enter')
    expect(card().text()).toContain('2 of 2')
    await key('Escape')
    expect(card().exists()).toBe(false)
    expect(labels()).not.toContain('Finish review')
    await press('1 to check')
    expect(card().text()).toContain('2 of 2')
    await nextTick()
    wrapper!.unmount()
    await open()
    expect(card().text()).toContain('2 of 2')
    await key('ArrowLeft')
    expect(card().text()).toContain('1 of 2')
  })

  it('the keys are never taken while something is typed', async () => {
    threads = [fixed('c1', 'One')]
    await open()
    const field = document.body.appendChild(document.createElement('input'))
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }))
    await flushPromises()
    expect(api.current.verify).not.toHaveBeenCalled()
    field.remove()
  })

  it('an answer Polaris did not take stays where it is and says so', async () => {
    threads = [fixed('c1', 'One')]
    api.current.verify = vi.fn(async () => false)
    await open()
    await press('Looks right')
    expect(card().text()).toContain('1 of 1')
    expect(card().text()).toContain('Could not save. Try again.')
  })

  it('without a starting point it asks for no changes; with one it could not read, the end says there may be more', async () => {
    await open()
    expect(api.current.changes).not.toHaveBeenCalled()
    expect(card().exists()).toBe(false)
    wrapper!.unmount()
    changes = null
    await open('abc1234')
    expect(card().text()).toContain('there may be more')
  })
})

describe('your own comments, in the same card', () => {
  beforeEach(() => (threads = [thread('c1'), thread('c2', { text: 'Wrong photo' })]))

  it('open from the pill; Edit, Add more and Delete act on the one shown', async () => {
    await open()
    expect(card().exists()).toBe(false)
    await press('2 comments')
    expect(card().text()).toContain('Comment 1 of 2')
    await press('Edit')
    expect(card().find('textarea').element.value).toBe('Make this bigger')
    await card().find('textarea').setValue('Much bigger')
    await press('Save')
    expect(api.current.edit).toHaveBeenCalledWith('c1', 'Much bigger')
    await press('Add more')
    await card().find('textarea').setValue('the icon too')
    await press('Add')
    expect(api.current.reply).toHaveBeenCalledWith('c1', 'the icon too', false)
    await press('Delete')
    expect(api.current.remove).not.toHaveBeenCalled()
    await press('Delete it?')
    expect(api.current.remove).toHaveBeenCalledWith('c1')
    expect(card().text()).toContain('Wrong photo')
    await press('Done')
    expect(card().exists()).toBe(false)
  })

  it('are read-only once an agent has them', async () => {
    api.current.state = vi.fn(async () => ({ sitting: 'building', open: 2, to_check: 0, unsent: 0 }))
    await open()
    await press('2 comments')
    expect(labels()).not.toContain('Edit')
    expect(card().text()).toContain('An agent is fixing your comments')
  })

  it('no comments: no such button', async () => {
    threads = []
    await open()
    expect(labels()).toEqual(['Comment', 'Finish review'])
  })
})

describe('composer', () => {
  it('has no wider / narrower buttons and no emoji — a mic icon, Cancel and Save', () => {
    const w = mount(Composer, { props: { el: document.body, api: {} as ReviewApi, busy: false } })
    expect(w.findAll('button').map(b => b.text())).toEqual(['', 'Cancel', 'Save ↵'])
    expect(w.find('button.mic').attributes('aria-label')).toBe('Talk')
  })
})
