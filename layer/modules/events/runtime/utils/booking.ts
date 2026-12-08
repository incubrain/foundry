import { WHATSAPP_HOSTS } from '../../../../shared/business-facts'
import { classifyReferral } from '../../../../shared/referrers'
import { IGNORE_SELECTOR, asElement } from './identity'

/**
 * `booking_click` (product-validator-j9u.7): one row per click on a booking or
 * WhatsApp link, so the consumer can count handoffs — "Booking handoffs" by
 * source, and "Agent-completed actions" once `visitor.class` (stamped
 * server-side at ingest from the User-Agent) says an agent clicked.
 *
 * Detection is by href, not by component, so a hand-written wa.me link in a
 * Markdown page counts the same as `<BookingLink>`:
 * - `whatsapp` — wa.me, api.whatsapp.com, whatsapp:// links;
 * - `tel` — tel: links;
 * - `url` — any link marked `data-booking` (BookingLink's booking-page channel;
 *   authors can mark their own).
 *
 * Content-free like every identity event: `target` is a host (or `tel`),
 * never the number, the prefilled text or the full URL.
 */

export type BookingClickChannel = 'whatsapp' | 'tel' | 'url'

export interface BookingClick {
  channel: BookingClickChannel
  /** `wa.me`, `tel`, or the booking page's host. */
  target: string
}

export const resolveBookingClick = (node: unknown): BookingClick | undefined => {
  const start = asElement(node)
  if (!start || start.closest(IGNORE_SELECTOR)) return undefined
  const anchor = start.closest('a[href]')
  if (!anchor) return undefined

  let url: URL
  try {
    url = new URL(anchor.getAttribute('href') || '', window.location.href)
  }
  catch {
    return undefined
  }

  if (url.protocol === 'tel:') return { channel: 'tel', target: 'tel' }
  if (url.protocol === 'whatsapp:') return { channel: 'whatsapp', target: 'whatsapp' }
  const host = url.hostname.toLowerCase()
  if ((WHATSAPP_HOSTS as readonly string[]).includes(host)) return { channel: 'whatsapp', target: host }
  if (anchor.hasAttribute('data-booking')) return { channel: 'url', target: host }
  return undefined
}

/**
 * Where the booking visitor came from — the playbook's handoff sources:
 * `search`, `ai-referral`, `mcp-card`, `profile`, plus `social`, `referral`
 * (any other site) and `direct`.
 *
 * Tagged links win over the Referer: an MCP card or a Business Profile
 * website link is attributed by the UTM the site owner put on it
 * (`utm_source=mcp` / `utm_medium=mcp-card`; `utm_medium=profile` or a
 * `utm_source` naming a profile platform).
 */
export type BookingSource = 'search' | 'ai-referral' | 'mcp-card' | 'profile' | 'social' | 'referral' | 'direct'

const PROFILE_SOURCES = new Set(['gbp', 'google-business-profile', 'business-profile', 'bing-places', 'apple-business'])

export function bookingSource(input: { referrer?: string, search?: string, selfHost?: string }): BookingSource {
  const params = new URLSearchParams(input.search ?? '')
  const utmSource = params.get('utm_source')?.toLowerCase() ?? ''
  const utmMedium = params.get('utm_medium')?.toLowerCase() ?? ''
  if (utmSource === 'mcp' || utmMedium === 'mcp-card') return 'mcp-card'
  if (utmMedium === 'profile' || PROFILE_SOURCES.has(utmSource)) return 'profile'
  const referral = classifyReferral({ referrer: input.referrer, utmSource, selfHost: input.selfHost })
  switch (referral?.class) {
    case 'ai-assistant': return 'ai-referral'
    case 'search': return 'search'
    case 'social': return 'social'
    case 'other': return 'referral'
    default: return 'direct'
  }
}

/**
 * Wrap `emit` for a raw DOM click. The landing attribution is read once, when
 * the handler is created on boot: `document.referrer` and the landing query
 * describe how this visit arrived, and an SPA navigation must not turn a
 * ChatGPT referral into `direct` by the time the visitor clicks "Book".
 */
export const createBookingEmitter = (
  emit: (click: BookingClick & { source: BookingSource }) => void,
  landing: { referrer?: string, search?: string, selfHost?: string },
) => {
  const source = bookingSource(landing)
  return (event: { target?: unknown } | null | undefined) => {
    const click = resolveBookingClick(event?.target)
    if (click) emit({ ...click, source })
  }
}
