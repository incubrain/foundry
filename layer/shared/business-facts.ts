/**
 * Business facts + site kind (product-validator-j9u.5).
 *
 * One block in `config/site.yml` describes the business once; this module turns
 * it into plain schema.org inputs (no `define*` calls — those are Nuxt
 * auto-imports, so the composables wrap these), the BookingLink hrefs and the
 * launch-check's expectations. Pure and dependency-free so it is unit-testable
 * and importable from `content.collections.ts`.
 *
 * Every output omits a key the config does not set — never an empty string in
 * the graph (same rule as `useOrganizationSchema`).
 */

/**
 * What the site is, which picks the schema type set emitted beside the core
 * graph (playbook § "Structured data by site type"):
 *
 * - `local-lodging` — LodgingBusiness (or a subtype via `business.type`) with
 *   Offers, Events and a ReserveAction.
 * - `local-service` — the most specific LocalBusiness subtype, same extras.
 * - `software` — Organization + SoftwareApplication with offers.
 * - `publisher` — Organization; Article/Person come from each post's frontmatter.
 * - `products` — Organization + one Product per offer.
 *
 * Unset means a plain Organization identity, the pre-j9u.5 behaviour.
 */
export const SITE_KINDS = ['local-lodging', 'local-service', 'software', 'publisher', 'products'] as const
export type SiteKind = (typeof SITE_KINDS)[number]

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export type Weekday = (typeof WEEKDAYS)[number]

export interface BusinessAddress {
  street?: string
  locality?: string
  region?: string
  postalCode?: string
  country?: string
}

export interface BusinessOffer {
  name: string
  description?: string
  price?: number
  currency?: string
  url?: string
  image?: string
}

export interface BusinessEvent {
  name: string
  startDate: string
  endDate?: string
  description?: string
  url?: string
}

export interface BusinessFacts {
  name?: string
  legalName?: string
  foundingYear?: number
  logo?: string
  mission?: string
  /** schema.org subtype, e.g. `LodgingBusiness`, `Campground`, `ProfessionalService`. */
  type?: string
  telephone?: string
  /** WhatsApp number; falls back to `telephone` for wa.me links. */
  whatsapp?: string
  email?: string
  address?: BusinessAddress
  geo?: { latitude: number, longitude: number }
  hours?: Array<{ days: Weekday[], opens: string, closes: string }>
  priceRange?: string
  checkinTime?: string
  checkoutTime?: string
  amenities?: string[]
  offers?: BusinessOffer[]
  events?: BusinessEvent[]
  /** `software` kind: SoftwareApplication.applicationCategory / operatingSystem. */
  category?: string
  operatingSystem?: string
  booking?: {
    /** A booking page URL; preferred over WhatsApp as the ReserveAction target. */
    url?: string
    /** Prefilled WhatsApp message. */
    message?: string
  }
}

type Node = Record<string, unknown>

const compact = (input: Node): Node =>
  Object.fromEntries(Object.entries(input).filter(([, value]) =>
    value !== undefined && value !== null && value !== ''
    && !(Array.isArray(value) && value.length === 0)))

export const isLocalKind = (kind?: SiteKind): boolean =>
  kind === 'local-lodging' || kind === 'local-service'

/** `+91 98765-43210` → `919876543210` (wa.me wants digits only, no `+`). */
export const phoneDigits = (phone?: string): string | undefined => {
  const digits = phone?.replace(/\D/g, '')
  return digits || undefined
}

export type BookingChannel = 'whatsapp' | 'tel' | 'url'

/** WhatsApp click-to-chat hosts — booking_click and the launch check both read this. */
export const WHATSAPP_HOSTS = ['wa.me', 'api.whatsapp.com', 'web.whatsapp.com'] as const

/** Default prefilled WhatsApp text when `booking.message` is not set. */
export const defaultBookingMessage = (name?: string): string =>
  name ? `Hello ${name}, I would like to make a booking.` : 'Hello, I would like to make a booking.'

/**
 * Deterministic booking link an agent can hand to its user (playbook § "Act").
 * Returns undefined when the facts do not support the channel.
 */
export function bookingHref(facts: BusinessFacts | undefined, channel: BookingChannel, message?: string): string | undefined {
  if (!facts) return undefined
  if (channel === 'url') return facts.booking?.url || undefined
  if (channel === 'tel') {
    const digits = phoneDigits(facts.telephone)
    return digits ? `tel:+${digits}` : undefined
  }
  const digits = phoneDigits(facts.whatsapp ?? facts.telephone)
  if (!digits) return undefined
  const text = message ?? facts.booking?.message ?? defaultBookingMessage(facts.name)
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

/** The URL a ReserveAction points at: booking page first, then WhatsApp. */
export const reserveTarget = (facts: BusinessFacts): string | undefined =>
  bookingHref(facts, 'url') ?? bookingHref(facts, 'whatsapp')

export function toOffer(offer: BusinessOffer): Node {
  return compact({
    '@type': 'Offer',
    'name': offer.name,
    'description': offer.description,
    'price': offer.price,
    'priceCurrency': offer.price !== undefined ? offer.currency : undefined,
    'url': offer.url,
  })
}

/** Organization fields shared by every kind. */
export function organizationInput(facts: BusinessFacts, socials?: Record<string, string>): Node {
  const sameAs = Object.values(socials ?? {}).filter(Boolean)
  return compact({
    name: facts.name,
    legalName: facts.legalName,
    foundingDate: facts.foundingYear ? String(facts.foundingYear) : undefined,
    logo: facts.logo,
    description: facts.mission,
    sameAs,
  })
}

/**
 * LocalBusiness (or subtype) identity for the `local-*` kinds. Carries the
 * facts Google's local-business docs list plus Offers and a ReserveAction —
 * the ReserveAction is vocabulary only (no documented reader), emitted so an
 * agent parsing the graph finds the booking link.
 */
export function localBusinessInput(facts: BusinessFacts, socials: Record<string, string> | undefined, kind: SiteKind): Node {
  const subtype = facts.type ?? (kind === 'local-lodging' ? 'LodgingBusiness' : undefined)
  const target = reserveTarget(facts)
  const address = facts.address
    ? compact({
        '@type': 'PostalAddress',
        'streetAddress': facts.address.street,
        'addressLocality': facts.address.locality,
        'addressRegion': facts.address.region,
        'postalCode': facts.address.postalCode,
        'addressCountry': facts.address.country,
      })
    : undefined
  return compact({
    ...organizationInput(facts, socials),
    '@type': subtype ? ['Organization', 'LocalBusiness', subtype] : ['Organization', 'LocalBusiness'],
    'telephone': facts.telephone,
    'email': facts.email,
    'address': address,
    'geo': facts.geo ? { '@type': 'GeoCoordinates', ...facts.geo } : undefined,
    'openingHoursSpecification': facts.hours?.map(h => ({
      '@type': 'OpeningHoursSpecification',
      'dayOfWeek': h.days,
      'opens': h.opens,
      'closes': h.closes,
    })),
    'priceRange': facts.priceRange,
    'checkinTime': facts.checkinTime,
    'checkoutTime': facts.checkoutTime,
    'amenityFeature': facts.amenities?.map(name => ({ '@type': 'LocationFeatureSpecification', name, 'value': true })),
    'makesOffer': facts.offers?.map(toOffer),
    'potentialAction': target
      ? { '@type': 'ReserveAction', 'name': 'Book', 'target': { '@type': 'EntryPoint', 'urlTemplate': target } }
      : undefined,
  })
}

/** Event nodes for dated sessions (local kinds). */
export const eventInputs = (facts: BusinessFacts): Node[] =>
  (facts.events ?? []).map(event => compact({
    name: event.name,
    startDate: event.startDate,
    endDate: event.endDate,
    description: event.description,
    url: event.url,
    location: facts.address
      ? compact({ '@type': 'Place', 'name': facts.name, 'address': compact({ '@type': 'PostalAddress', 'addressLocality': facts.address.locality, 'addressRegion': facts.address.region, 'addressCountry': facts.address.country }) })
      : undefined,
  }))

/** SoftwareApplication for the `software` kind. */
export const softwareAppInput = (facts: BusinessFacts): Node => compact({
  name: facts.name,
  description: facts.mission,
  applicationCategory: facts.category,
  operatingSystem: facts.operatingSystem,
  offers: facts.offers?.map(toOffer),
})

/** One Product per offer for the `products` kind. */
export const productInputs = (facts: BusinessFacts): Node[] =>
  (facts.offers ?? []).map(offer => compact({
    name: offer.name,
    description: offer.description,
    image: offer.image,
    offers: toOffer(offer),
  }))
