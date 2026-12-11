import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ReviewPill from '@incubrain/foundry/modules/review/runtime/overlay/ReviewPill.vue'
import SlideCard from '@incubrain/foundry/modules/review/runtime/overlay/SlideCard.vue'
import Composer from '@incubrain/foundry/modules/review/runtime/overlay/Composer.vue'
import type { ReviewApi } from '@incubrain/foundry/modules/review/runtime/overlay/api'
import type { SiteState } from '@incubrain/foundry/modules/review/runtime/overlay/sitting'
import type { Pin } from '@incubrain/foundry/modules/review/runtime/overlay/useAnchors'
import type { PinState } from '@incubrain/foundry/modules/review/runtime/overlay/types'

const pin = (state: PinState): Pin => ({
  thread: { root: { id: 't1', parent: null, ref: 'site:x/', text: 'Make this bigger', status: 'open', anchor: null, at: '' }, replies: [] },
  n: 1,
  el: null,
  state,
  here: true,
  style: {},
})
const api = (over: Partial<ReviewApi> = {}) => ({ end: vi.fn(async () => ({ ok: true as const, threads: 1, closed: false })), verify: vi.fn(async () => true), edit: vi.fn(async () => true), remove: vi.fn(async () => true), reply: vi.fn(async () => true), reviewLogs: vi.fn(async () => 0), ...over }) as unknown as ReviewApi
const pill = (state: SiteState | null, pins: Pin[], a: ReviewApi) => mount(ReviewPill, { props: { active: false, list: false, pins, state, api: a } })
const button = (w: ReturnType<typeof pill>, text: string) => w.findAll('button').find(b => b.text() === text)

describe('pill: End review', () => {
  it('offers the one send while threads are open; clicking sends once and asks for a refresh', async () => {
    const a = api()
    const w = pill({ sitting: 'reviewing', open: 2, to_check: 0 }, [pin('queued')], a)
    await button(w, 'End review')!.trigger('click')
    await flushPromises()
    expect(a.end).toHaveBeenCalledOnce()
    expect(w.emitted('changed')).toHaveLength(1)
    expect(w.text()).toContain('1 comment')
  })

  it('shows "Sent — fixing…" and no send button while a run is building', () => {
    const w = pill({ sitting: 'building', open: 0, to_check: 0 }, [pin('queued')], api())
    expect(w.text()).toContain('Sent — fixing…')
    expect(button(w, 'End review')).toBeUndefined()
  })

  it('says it waits on a Polaris decision, with no send button, while blocked', () => {
    const w = pill({ sitting: 'blocked', open: 2, to_check: 0 }, [pin('queued')], api())
    expect(w.text()).toContain('Waiting on you — decision in Polaris')
    expect(button(w, 'End review')).toBeUndefined()
  })

  it('shows "N to check" with a Reload, then "All checked"', () => {
    const check = pill({ sitting: 'verify', open: 0, to_check: 3 }, [pin('fixed')], api())
    expect(check.text()).toContain('3 to check')
    expect(button(check, 'Reload')).toBeDefined()
    expect(pill({ sitting: 'done', open: 0, to_check: 0 }, [pin('verified')], api()).text()).toContain('All checked')
  })

  it('says so inline when Polaris answers 409, and shows no send button when nothing is open', async () => {
    const w = pill({ sitting: 'reviewing', open: 1, to_check: 0 }, [pin('queued')], api({ end: async () => ({ ok: false, reason: 'none' }) }))
    await button(w, 'End review')!.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Nothing open to send')
    expect(button(pill({ sitting: 'reviewing', open: 0, to_check: 0 }, [], api()), 'End review')).toBeUndefined()
  })
})

const card = (state: PinState, a: ReviewApi, editable = false) => mount(SlideCard, { props: { pin: pin(state), api: a, editable, focused: false } })
const labels = (w: { findAll: (s: string) => { text: () => string }[] }) => w.findAll('button').map(b => b.text())

describe('slideover card: verify on the page', () => {
  it('a fixed pin offers Reload to see it, Reopen and Looks right; Looks right verifies', async () => {
    const a = api()
    const w = card('fixed', a)
    expect(labels(w)).toEqual(expect.arrayContaining(['Reload to see it', 'Reopen', 'Looks right']))
    await w.findAll('button').find(b => b.text() === 'Looks right')!.trigger('click')
    await flushPromises()
    expect(a.verify).toHaveBeenCalledWith('t1', 'ok', '')
    expect(w.emitted('changed')).toHaveLength(1)
  })

  it('Reopen sends what is still off; a failed save says so', async () => {
    const a = api({ verify: vi.fn(async () => false) })
    const w = card('fixed', a)
    await w.find('input').setValue('still too small')
    await w.findAll('button').find(b => b.text() === 'Reopen')!.trigger('click')
    await flushPromises()
    expect(a.verify).toHaveBeenCalledWith('t1', 'reopen', 'still too small')
    expect(w.text()).toContain('Could not save')
  })
})

describe('slideover card: change a comment before End review', () => {
  it('Edit rewords it in place, typed or spoken', async () => {
    const a = api()
    const w = card('queued', a, true)
    await w.findAll('button').find(b => b.text() === 'Edit')!.trigger('click')
    expect(w.find('textarea').element.value).toBe('Make this bigger')
    await w.find('textarea').setValue('Make this much bigger')
    await w.findAll('button').find(b => b.text() === 'Save')!.trigger('click')
    await flushPromises()
    expect(a.edit).toHaveBeenCalledWith('t1', 'Make this much bigger')
    expect(w.emitted('changed')).toHaveLength(1)
    expect(w.find('textarea').exists()).toBe(false)
  })

  it('Add context adds a reply; the field has the Polaris mic, not an emoji', async () => {
    const a = api()
    const w = card('queued', a, true)
    await w.findAll('button').find(b => b.text() === 'Add context')!.trigger('click')
    expect(w.find('textarea').element.value).toBe('')
    expect(w.find('button.mic svg').exists()).toBe(true)
    await w.find('textarea').setValue('the icon too')
    await w.find('textarea').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(a.reply).toHaveBeenCalledWith('t1', 'the icon too', false)
  })

  it('Delete asks once, then removes', async () => {
    const a = api()
    const w = card('queued', a, true)
    const del = () => w.findAll('button').find(b => b.text().startsWith('Delete'))!
    await del().trigger('click')
    expect(a.remove).not.toHaveBeenCalled()
    expect(del().text()).toBe('Delete it?')
    await del().trigger('click')
    await flushPromises()
    expect(a.remove).toHaveBeenCalledWith('t1')
  })

  it('once handed to a run it is read-only', () => {
    expect(labels(card('queued', api(), false))).not.toContain('Edit')
  })
})

describe('composer', () => {
  it('has no wider / narrower buttons and no emoji — a mic icon, Cancel and Save', () => {
    const w = mount(Composer, { props: { el: document.body, api: api(), busy: false } })
    expect(labels(w)).toEqual(['', 'Cancel', 'Save ↵'])
    expect(w.find('button.mic').attributes('aria-label')).toBe('Talk')
    expect(w.text()).not.toMatch(/wider|narrower|🎙/)
  })
})
