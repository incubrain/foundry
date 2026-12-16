/**
 * `visitor.country` — where the request came from, as an ISO 3166-1 alpha-2 code.
 *
 * Read from the header Cloudflare adds to every request it proxies, so there is
 * no GeoIP database to ship and the IP is never looked up here. Country is as
 * fine as it gets on purpose: region and city would narrow a low-traffic site's
 * visitors down to individuals.
 */

/** Set by Cloudflare's "IP Geolocation", which is on by default. */
export const COUNTRY_HEADER = 'cf-ipcountry'

/** Cloudflare's "no country data". Its Tor code, `T1`, already fails the letters-only check. */
const UNKNOWN = 'XX'

/** Undefined when the header is missing (not behind Cloudflare), unknown, Tor or malformed. */
export function readCountry(header: string | undefined | null): string | undefined {
  const code = header?.trim().toUpperCase()
  return code && code !== UNKNOWN && /^[A-Z]{2}$/.test(code) ? code : undefined
}
