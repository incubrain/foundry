// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { parsePublishAt, postState } from '@incubrain/foundry/modules/blog/core/post.mjs'
import { longDate } from '@incubrain/foundry/modules/blog/runtime/utils/meta'

// Liveness audit: publishAt parsing edge cases against core/post.mjs.
// The fixture's content DB stores every publishAt as the literal frontmatter
// string (Nuxt Content's YAML keeps unquoted timestamps as strings; the
// column is VARCHAR), so string inputs are what the server really sees.
const NOW = new Date('2026-11-05T12:00:00.000Z')
const state = (publishAt: unknown, draft: unknown = false) => postState({ publishAt, draft }, NOW)

const ORIGINAL_TZ = process.env.TZ
afterEach(() => {
  process.env.TZ = ORIGINAL_TZ
})

describe('liveness: publishAt parsing', () => {
  it('reads Z, numeric offsets (with or without colon) and no-zone strings as absolute instants', () => {
    expect(parsePublishAt('2030-01-01T09:00:00Z')?.toISOString()).toBe('2030-01-01T09:00:00.000Z')
    expect(parsePublishAt('2030-01-01T09:00:00+05:30')?.toISOString()).toBe('2030-01-01T03:30:00.000Z')
    expect(parsePublishAt('2030-01-01T09:00:00+0530')?.toISOString()).toBe('2030-01-01T03:30:00.000Z')
    expect(parsePublishAt('2030-01-01T09:00:00')?.toISOString()).toBe('2030-01-01T09:00:00.000Z')
    expect(parsePublishAt('2026-01-01')?.toISOString()).toBe('2026-01-01T00:00:00.000Z')
  })

  it('no-zone strings do not depend on the host time zone', () => {
    for (const tz of ['UTC', 'Asia/Kolkata', 'Pacific/Honolulu', 'Pacific/Kiritimati']) {
      process.env.TZ = tz
      expect(parsePublishAt('2030-01-01T09:00:00')?.toISOString()).toBe('2030-01-01T09:00:00.000Z')
      expect(state('2026-11-05T11:59:59')).toBe('live')
      expect(state('2026-11-05T12:00:01')).toBe('scheduled')
    }
  })

  it('accepts a YAML Date object (if a parser ever hands one over)', () => {
    expect(state(new Date('2026-01-01T09:00:00Z'))).toBe('live')
    expect(state(new Date('2030-01-01T09:00:00Z'))).toBe('scheduled')
    expect(state(new Date('nope'))).toBe('draft')
  })

  it('exact-now boundary is live; one millisecond later is scheduled', () => {
    expect(state('2026-11-05T12:00:00Z')).toBe('live')
    expect(state('2026-11-05T12:00:00.001Z')).toBe('scheduled')
    expect(state('2026-11-05T17:29:00+05:30')).toBe('live')
    expect(state('2026-11-05T17:31:00+05:30')).toBe('scheduled')
  })

  it('fails closed (draft) on every malformed or non-string value', () => {
    for (const bad of [
      'not-a-date', '', undefined, null, 1767258000000, 1767258000, true, {}, ['2026-01-01'],
      '2026-02-29', '2026-11-05T24:00:00Z', '2026-11-05T12:00:60Z', '2026-01-01T00:00:00+25:00',
      '2026-01-01T00:00:00+05:99', '2026-01-01T00:00:00 +05:30', '2026-01-01T00:00:00+05',
      '2026-W01', '2026-1-1', '20260101', '+002026-01-01T00:00:00Z', '2026-01-01T00Z',
    ]) {
      expect(state(bad), JSON.stringify(bad)).toBe('draft')
    }
  })

  it('far past is live, far future is scheduled', () => {
    expect(state('1970-01-01T00:00:00Z')).toBe('live')
    expect(state('9999-12-31T23:59:59Z')).toBe('scheduled')
  })

  it('draft wins over any publishAt; only false/null/undefined count as not-draft', () => {
    for (const d of [true, 'false', 'no', 0, 1, '', 'true']) {
      expect(state('2026-01-01T00:00:00Z', d), JSON.stringify(d)).toBe('draft')
    }
    expect(state('2026-01-01T00:00:00Z', null)).toBe('live')
    expect(state('2026-01-01T00:00:00Z', undefined)).toBe('live')
  })

  it('an unparseable "now" fails closed', () => {
    expect(postState({ publishAt: '2026-01-01T00:00:00Z' }, 'garbage' as unknown as Date)).toBe('draft')
  })
})

describe('liveness: no-zone publishAt outside the liveness check', () => {
  // audit: LIVE-6 no-zone publishAt displayed in host-local time, liveness in UTC — remove .fails when fixed
  it.fails('the card/byline date of a no-zone publishAt matches the UTC instant liveness uses, in any TZ', () => {
    process.env.TZ = 'Pacific/Honolulu'
    // parsePublishAt reads this as 2026-01-01T20:00Z (January 1); longDate()
    // feeds it to `new Date()`, which reads it as Honolulu time → 06:00Z Jan 2.
    expect(longDate('2026-01-01T20:00:00')).toBe(longDate('2026-01-01T20:00:00Z'))
  })
})
