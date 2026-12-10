import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import NoteBox from '@incubrain/foundry/modules/review/runtime/overlay/NoteBox.vue'
import { useLiveWords } from '@incubrain/foundry/modules/review/runtime/overlay/useLiveWords'
import type { ReviewApi } from '@incubrain/foundry/modules/review/runtime/overlay/api'

afterEach(() => vi.unstubAllGlobals())

describe('live words', () => {
  it('re-transcribes the whole take so far, one request at a time, and shows the latest words', async () => {
    let release!: () => void
    const transcribe = vi.fn<ReviewApi['transcribe']>()
      .mockImplementationOnce(() => new Promise(r => (release = () => r({ text: 'make the', took_ms: 1 }))))
      .mockResolvedValue({ text: 'make the button green', took_ms: 1 })
    const live = useLiveWords({ transcribe } as unknown as ReviewApi)
    live.begin('audio/webm')
    live.add(new Blob(['a']))
    live.add(new Blob(['b'])) // arrives while the first is in flight: no second request
    expect(transcribe).toHaveBeenCalledOnce()
    release()
    await flushPromises()
    expect(live.interim.value).toBe('make the')
    const out = await live.finish() // the final pass hears the complete take
    expect((transcribe.mock.calls.at(-1)![0] as Blob).size).toBe(2)
    expect(out?.text).toBe('make the button green')
    expect(live.interim.value).toBe('')
  })

  it('ignores empty slices', () => {
    const transcribe = vi.fn()
    const live = useLiveWords({ transcribe } as unknown as ReviewApi)
    live.begin('audio/webm')
    live.add(new Blob([]))
    expect(transcribe).not.toHaveBeenCalled()
  })
})

describe('tap Space to talk', () => {
  const box = (text: string) => {
    const getUserMedia = vi.fn(() => new Promise<MediaStream>(() => {}))
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
    const w = mount(NoteBox, { props: { api: {} as ReviewApi, placeholder: 'p', modelValue: text } })
    return { w, getUserMedia }
  }

  it('an empty field: a Space tap starts a take and types nothing', async () => {
    const { w, getUserMedia } = box('')
    const e = new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true })
    w.find('textarea').element.dispatchEvent(e)
    expect(getUserMedia).toHaveBeenCalledOnce()
    expect(e.defaultPrevented).toBe(true)
  })

  it('a held key (repeat) does not toggle again — tap, never hold', () => {
    const { w, getUserMedia } = box('')
    w.find('textarea').element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', repeat: true, cancelable: true }))
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  it('once words are typed, Space is a space', () => {
    const { w, getUserMedia } = box('make it')
    const e = new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true })
    w.find('textarea').element.dispatchEvent(e)
    expect(getUserMedia).not.toHaveBeenCalled()
    expect(e.defaultPrevented).toBe(false)
  })
})
