import { describe, it, expect } from 'vitest'
import { readCountry } from '@incubrain/foundry/modules/events/server/utils/visitor-country'

describe('readCountry', () => {
  it('reads a two-letter country code, uppercased', () => {
    expect(readCountry('IN')).toBe('IN')
    expect(readCountry(' in ')).toBe('IN')
  })

  it('is undefined without the header (site not behind Cloudflare)', () => {
    expect(readCountry(undefined)).toBeUndefined()
    expect(readCountry(null)).toBeUndefined()
    expect(readCountry('')).toBeUndefined()
  })

  it('drops Cloudflare\'s unknown and Tor codes', () => {
    expect(readCountry('XX')).toBeUndefined()
    expect(readCountry('T1')).toBeUndefined()
  })

  it('drops anything that is not a country code', () => {
    expect(readCountry('India')).toBeUndefined()
    expect(readCountry('I')).toBeUndefined()
    expect(readCountry('IN, US')).toBeUndefined()
  })
})
