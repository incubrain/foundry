import { describe, expect, it, vi } from 'vitest'
import { MAX_TEXT, formatArgs, safeStringify } from '@incubrain/foundry/modules/review/runtime/console/format'
import { installForwarder } from '@incubrain/foundry/modules/review/runtime/console/forward'
import { parentOrigin } from '@incubrain/foundry/modules/review/runtime/console/parent'

const POLARIS = 'http://127.0.0.1:4317'

describe('console format', () => {
  it('strings as-is, errors by stack, the rest stringified, space-joined', () => {
    const err = new Error('boom')
    expect(formatArgs(['a', 1, { b: 2 }, null, undefined])).toBe('a 1 {"b":2} null undefined')
    expect(formatArgs([err])).toBe(err.stack)
  })
  it('never throws on cycles, functions, symbols, bigints or hostile getters', () => {
    const o: Record<string, unknown> = { f: function named() {}, s: Symbol('x'), n: 1n }
    o.self = o
    expect(safeStringify(o)).toBe('{"f":"[Function named]","s":"Symbol(x)","n":"1n","self":"[Circular]"}')
    const no = () => {
      throw new Error('no')
    }
    const bad = { toJSON: no, toString: no }
    expect(safeStringify(bad)).toBe('[unserializable]')
  })
  it('clips to 4000 chars', () => {
    expect(formatArgs(['x'.repeat(9000)])).toHaveLength(MAX_TEXT)
  })
})

function fakeWin(ancestor: string | null = POLARIS) {
  const listeners: Record<string, (e: unknown) => void> = {}
  const original = { log: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }
  const win = {
    parent: { postMessage: vi.fn() },
    location: { ancestorOrigins: ancestor ? [ancestor] : undefined },
    console: { ...original } as unknown as Console,
    addEventListener: vi.fn((type: string, fn: (e: unknown) => void) => { listeners[type] = fn }),
  }
  return { win, original, listeners, post: win.parent.postMessage }
}

describe('console forwarder', () => {
  it('calls the original, then posts the agreed shape to the parent at its exact origin', () => {
    const { win, original, post } = fakeWin()
    expect(installForwarder(win as never)).toBe(true)
    win.console.warn('hi', { a: 1 })
    expect(original.warn).toHaveBeenCalledWith('hi', { a: 1 })
    expect(post).toHaveBeenCalledWith({ type: 'polaris-review:console', level: 'warn', text: 'hi {"a":1}', at: expect.any(Number) }, POLARIS)
  })
  it('installs once, and not at all when not framed', () => {
    const { win, post } = fakeWin()
    installForwarder(win as never)
    expect(installForwarder(win as never)).toBe(false)
    win.console.log('once')
    expect(post).toHaveBeenCalledTimes(1)
    const top = { console, addEventListener: vi.fn(), location: { ancestorOrigins: [] } } as Record<string, unknown>
    top.parent = top
    expect(installForwarder(top as never)).toBe(false)
  })
  it('stays off when the parent is not loopback or its origin is unknown, so an embedder learns nothing', () => {
    for (const ancestor of ['https://evil.example', 'http://127.0.0.1:4317.evil.example', null]) {
      const { win, original, post } = fakeWin(ancestor)
      expect(installForwarder(win as never)).toBe(false)
      expect(win.console.log).toBe(original.log)
      expect(post).not.toHaveBeenCalled()
    }
    expect(parentOrigin({ parent: {}, location: { ancestorOrigins: ['http://localhost:3000'] } } as never)).toBe('http://localhost:3000')
  })
  it('does not recurse, and swallows a throwing postMessage', () => {
    const { win, post } = fakeWin()
    installForwarder(win as never)
    post.mockImplementation(() => {
      win.console.log('inside')
      throw new Error('clone')
    })
    expect(() => win.console.error('x')).not.toThrow()
    expect(post).toHaveBeenCalledTimes(1)
  })
  it('forwards uncaught errors, rejections, and Ctrl+` as drawer', () => {
    const { win, post, listeners } = fakeWin()
    installForwarder(win as never)
    listeners.error!({ message: 'bad', filename: 'a.js', lineno: 3, colno: 7, error: null })
    expect(post.mock.calls[0]![0]).toMatchObject({ level: 'error', text: 'Uncaught bad (a.js:3:7)' })
    listeners.error!({ message: 'Uncaught Error: bad', filename: 'a.js', lineno: 3, colno: 7, error: null })
    expect(post.mock.calls.pop()![0]).toMatchObject({ text: 'Uncaught Error: bad (a.js:3:7)' })
    listeners.unhandledrejection!({ reason: 'nope' })
    expect(post.mock.calls[1]![0]).toMatchObject({ level: 'error', text: 'Unhandled rejection: nope' })
    const preventDefault = vi.fn()
    listeners.keydown!({ ctrlKey: true, code: 'Backquote', preventDefault })
    listeners.keydown!({ ctrlKey: false, code: 'Space', preventDefault })
    expect(preventDefault).toHaveBeenCalledTimes(1)
    expect(post.mock.calls[2]).toEqual([{ type: 'polaris-review:drawer' }, POLARIS])
  })
})
