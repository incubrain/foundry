import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  bookingSource,
  createBookingEmitter,
  resolveBookingClick,
} from '@incubrain/foundry/modules/events/runtime/utils/booking'

// product-validator-j9u.7: booking_click on every booking / WhatsApp link.
const render = (html: string) => {
  document.body.innerHTML = html
  return (selector: string) => document.querySelector(selector)!
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('resolveBookingClick', () => {
  it('detects wa.me and api.whatsapp.com links, by host only', () => {
    const find = render('<a id="a" href="https://wa.me/919876543210?text=Hi"><span>Book</span></a><a id="b" href="https://api.whatsapp.com/send?phone=1">x</a>')
    expect(resolveBookingClick(find('#a span'))).toEqual({ channel: 'whatsapp', target: 'wa.me' })
    expect(resolveBookingClick(find('#b'))).toEqual({ channel: 'whatsapp', target: 'api.whatsapp.com' })
  })

  it('detects tel: links without leaking the number', () => {
    const find = render('<a id="t" href="tel:+919876543210">Call</a>')
    expect(resolveBookingClick(find('#t'))).toEqual({ channel: 'tel', target: 'tel' })
  })

  it('detects a booking page only when marked data-booking', () => {
    const find = render('<a id="m" data-booking="url" href="https://book.example/x">Book</a><a id="u" href="https://book.example/x">Book</a>')
    expect(resolveBookingClick(find('#m'))).toEqual({ channel: 'url', target: 'book.example' })
    expect(resolveBookingClick(find('#u'))).toBeUndefined()
  })

  it('ignores plain links, non-links and data-signal-ignore', () => {
    const find = render('<a id="p" href="/rooms">Rooms</a><p id="x">text</p><div data-signal-ignore><a id="i" href="https://wa.me/1">x</a></div>')
    expect(resolveBookingClick(find('#p'))).toBeUndefined()
    expect(resolveBookingClick(find('#x'))).toBeUndefined()
    expect(resolveBookingClick(find('#i'))).toBeUndefined()
    expect(resolveBookingClick(null)).toBeUndefined()
  })
})

describe('bookingSource', () => {
  it.each([
    [{ referrer: 'https://chatgpt.com/' }, 'ai-referral'],
    [{ search: '?utm_source=chatgpt.com' }, 'ai-referral'],
    [{ referrer: 'https://www.google.com/' }, 'search'],
    [{ referrer: 'https://t.co/abc' }, 'social'],
    [{ referrer: 'https://blog.example.org/' }, 'referral'],
    [{ search: '?utm_source=mcp' }, 'mcp-card'],
    [{ search: '?utm_medium=mcp-card', referrer: 'https://claude.ai/' }, 'mcp-card'],
    [{ search: '?utm_source=gbp&utm_medium=organic' }, 'profile'],
    [{ search: '?utm_medium=profile', referrer: 'https://www.google.com/' }, 'profile'],
    [{}, 'direct'],
    [{ referrer: 'https://udmal.com/rooms', selfHost: 'udmal.com' }, 'direct'],
  ] as const)('%o → %s', (input, expected) => {
    expect(bookingSource(input)).toBe(expected)
  })
})

describe('createBookingEmitter', () => {
  it('emits channel, target and the landing source for a booking click only', () => {
    const emit = vi.fn()
    const handler = createBookingEmitter(emit, { referrer: 'https://www.perplexity.ai/', selfHost: 'udmal.com' })
    const find = render('<a id="w" href="https://wa.me/1">Book</a><a id="p" href="/rooms">Rooms</a>')

    handler({ target: find('#p') })
    handler({ target: find('#w') })

    expect(emit).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledWith({ channel: 'whatsapp', target: 'wa.me', source: 'ai-referral' })
  })
})
