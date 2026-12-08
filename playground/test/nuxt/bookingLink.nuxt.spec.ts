// @vitest-environment nuxt
//
// product-validator-2z0.1: BookingLink renders a prefilled wa.me / tel: /
// booking-page link from config/site.yml business facts, with an accessible
// label naming the business, and the `data-booking` marker booking_click reads.
import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import BookingLink from '@incubrain/foundry/app/components/content/BookingLink.vue'
import { resolveBookingClick } from '@incubrain/foundry/modules/events/runtime/utils/booking'

const business = {
  name: 'River Stay',
  telephone: '+91 98765 43210',
  booking: { url: 'https://book.example/river', message: 'Hi, is a room free?' },
}

const mount = (props: Record<string, unknown>, site: unknown = { business }) =>
  mountSuspended(BookingLink, {
    props,
    global: { provide: { site_config: ref(site) } },
  })

describe('BookingLink', () => {
  it('renders a prefilled WhatsApp link by default', async () => {
    const wrapper = await mount({})
    const link = wrapper.find('a')

    expect(link.attributes('href')).toBe(`https://wa.me/919876543210?text=${encodeURIComponent('Hi, is a room free?')}`)
    expect(link.attributes('aria-label')).toBe('Book on WhatsApp with River Stay')
    expect(link.attributes('data-booking')).toBe('whatsapp')
  })

  it('renders tel: and booking-page channels with their own labels', async () => {
    const tel = (await mount({ channel: 'tel' })).find('a')
    expect(tel.attributes('href')).toBe('tel:+919876543210')
    expect(tel.attributes('aria-label')).toBe('Call to book with River Stay')

    const url = (await mount({ channel: 'url', label: 'Reserve a room' })).find('a')
    expect(url.attributes('href')).toBe('https://book.example/river')
    expect(url.attributes('aria-label')).toBe('Reserve a room with River Stay')
  })

  it('is detectable by the booking_click emitter', async () => {
    const wrapper = await mount({ channel: 'url' })

    expect(resolveBookingClick(wrapper.find('a').element)).toEqual({ channel: 'url', target: 'book.example' })
  })

  it('renders nothing when the facts cannot support the channel', async () => {
    const wrapper = await mount({}, { business: { name: 'No phone' } })

    expect(wrapper.find('a').exists()).toBe(false)
  })
})
