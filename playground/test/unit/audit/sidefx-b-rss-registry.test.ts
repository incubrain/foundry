import { describe, expect, it } from 'vitest'
import { getRSSHandler } from '../../../../layer/modules/rss/server/utils/rss-registry'

describe('rss registry lookup (sidefx-b)', () => {
  // audit: /rss/:collection answers Object.prototype keys (constructor, toString) with a 200 — remove .fails when fixed
  it.fails('does not treat Object.prototype keys as registered feeds', () => {
    expect(getRSSHandler('constructor')).toBeNull()
    expect(getRSSHandler('toString')).toBeNull()
    expect(getRSSHandler('__proto__')).toBeNull()
  })
})
