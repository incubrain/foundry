import { describe, it, expect } from 'vitest'
import {
  bookingHref,
  eventInputs,
  localBusinessInput,
  organizationInput,
  phoneDigits,
  productInputs,
  softwareAppInput,
} from '@incubrain/foundry/shared/business-facts'
import type { BusinessFacts } from '@incubrain/foundry/shared/business-facts'

// A Maharashtra homestay with WhatsApp booking — the Udmal pilot's shape.
const lodging: BusinessFacts = {
  name: 'River Stay',
  logo: '/logo.png',
  telephone: '+91 98765 43210',
  address: { street: 'Plot 4', locality: 'Udmal', region: 'Maharashtra', country: 'IN' },
  geo: { latitude: 19.1, longitude: 73.5 },
  hours: [{ days: ['Monday', 'Tuesday'], opens: '08:00', closes: '20:00' }],
  priceRange: '₹₹',
  checkinTime: '13:00',
  amenities: ['Parking', 'Wi-Fi'],
  offers: [{ name: 'Riverside room', price: 3500, currency: 'INR' }],
  events: [{ name: 'Star night', startDate: '2027-01-10T19:00:00+05:30' }],
}

describe('phoneDigits / bookingHref', () => {
  it('strips everything but digits', () => {
    expect(phoneDigits('+91 98765-43210')).toBe('919876543210')
    expect(phoneDigits('')).toBeUndefined()
  })

  it('builds a prefilled wa.me link from telephone when no whatsapp number is set', () => {
    const href = bookingHref(lodging, 'whatsapp')!
    expect(href.startsWith('https://wa.me/919876543210?text=')).toBe(true)
    expect(decodeURIComponent(href.split('text=')[1]!)).toBe('Hello River Stay, I would like to make a booking.')
  })

  it('prefers whatsapp over telephone and a caller message over the config message', () => {
    const facts = { ...lodging, whatsapp: '+91 11111 22222', booking: { message: 'From config' } }
    expect(bookingHref(facts, 'whatsapp')).toBe(`https://wa.me/911111122222?text=${encodeURIComponent('From config')}`)
    expect(bookingHref(facts, 'whatsapp', 'Hi')).toBe('https://wa.me/911111122222?text=Hi')
  })

  it('builds tel: and booking-page links, undefined when the facts lack them', () => {
    expect(bookingHref(lodging, 'tel')).toBe('tel:+919876543210')
    expect(bookingHref(lodging, 'url')).toBeUndefined()
    expect(bookingHref({ ...lodging, booking: { url: 'https://book.example/x' } }, 'url')).toBe('https://book.example/x')
    expect(bookingHref({ name: 'No phone' }, 'whatsapp')).toBeUndefined()
    expect(bookingHref(undefined, 'tel')).toBeUndefined()
  })
})

describe('organizationInput', () => {
  it('omits unset keys and empty socials', () => {
    expect(organizationInput({ name: 'Bare Co' }, { x: '' })).toEqual({ name: 'Bare Co' })
  })
})

describe('localBusinessInput', () => {
  const node = localBusinessInput(lodging, { instagram: 'https://instagram.com/riverstay' }, 'local-lodging')

  it('types a lodging site as Organization + LocalBusiness + LodgingBusiness', () => {
    expect(node['@type']).toEqual(['Organization', 'LocalBusiness', 'LodgingBusiness'])
  })

  it('honours a more specific subtype and a plain local-service site', () => {
    expect(localBusinessInput({ ...lodging, type: 'BedAndBreakfast' }, undefined, 'local-lodging')['@type'])
      .toEqual(['Organization', 'LocalBusiness', 'BedAndBreakfast'])
    expect(localBusinessInput({ name: 'Plumber' }, undefined, 'local-service')['@type'])
      .toEqual(['Organization', 'LocalBusiness'])
  })

  it('maps address, geo, hours, amenities, offers and sameAs', () => {
    expect(node.address).toEqual({
      '@type': 'PostalAddress',
      'streetAddress': 'Plot 4',
      'addressLocality': 'Udmal',
      'addressRegion': 'Maharashtra',
      'addressCountry': 'IN',
    })
    expect(node.geo).toEqual({ '@type': 'GeoCoordinates', 'latitude': 19.1, 'longitude': 73.5 })
    expect(node.openingHoursSpecification).toEqual([
      { '@type': 'OpeningHoursSpecification', 'dayOfWeek': ['Monday', 'Tuesday'], 'opens': '08:00', 'closes': '20:00' },
    ])
    expect(node.amenityFeature).toHaveLength(2)
    expect(node.makesOffer).toEqual([{ '@type': 'Offer', 'name': 'Riverside room', 'price': 3500, 'priceCurrency': 'INR' }])
    expect(node.sameAs).toEqual(['https://instagram.com/riverstay'])
    expect(node.checkinTime).toBe('13:00')
  })

  it('points a ReserveAction at the booking page, else WhatsApp', () => {
    const action = node.potentialAction as { '@type': string, 'target': { urlTemplate: string } }
    expect(action['@type']).toBe('ReserveAction')
    expect(action.target.urlTemplate).toMatch(/^https:\/\/wa\.me\/919876543210/)
    const withPage = localBusinessInput({ ...lodging, booking: { url: 'https://book.example' } }, undefined, 'local-lodging')
    expect((withPage.potentialAction as { target: { urlTemplate: string } }).target.urlTemplate).toBe('https://book.example')
    expect(localBusinessInput({ name: 'No contact' }, undefined, 'local-service').potentialAction).toBeUndefined()
  })
})

describe('type-set inputs', () => {
  it('maps dated events with the business address as location', () => {
    const [event] = eventInputs(lodging)
    expect(event).toMatchObject({ name: 'Star night', startDate: '2027-01-10T19:00:00+05:30' })
    expect((event!.location as Record<string, unknown>)['@type']).toBe('Place')
  })

  it('maps a SoftwareApplication with category and offers', () => {
    const app = softwareAppInput({ name: 'Polaris', category: 'BusinessApplication', offers: [{ name: 'Pro', price: 20, currency: 'USD' }] })
    expect(app).toMatchObject({ name: 'Polaris', applicationCategory: 'BusinessApplication' })
    expect(app.offers).toEqual([{ '@type': 'Offer', 'name': 'Pro', 'price': 20, 'priceCurrency': 'USD' }])
  })

  it('maps one Product per offer', () => {
    const products = productInputs({ name: 'Shop', offers: [{ name: 'Mug', price: 10, currency: 'USD' }, { name: 'Cap' }] })
    expect(products).toHaveLength(2)
    expect(products[1]).toEqual({ name: 'Cap', offers: { '@type': 'Offer', 'name': 'Cap' } })
  })
})
