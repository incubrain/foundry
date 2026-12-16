import type { Storage } from 'unstorage'
import type { H3Event } from 'h3'
import { consola } from 'consola'
import type { SignalInput, SignalRow, SignalStoreMeta, SignalVisitor } from '../../runtime/types/signal'
import { resolveSignalEnv } from './signal-env'
import { COUNTRY_HEADER, readCountry } from './visitor-country'
import { describeDevice } from './visitor-device'
import { createSaltKeeper, hashVisitor } from './visitor-hash'
import type { SaltKeeper } from './visitor-hash'

/**
 * Ring-buffer depth, sized from the identity-event stream.
 *
 * Before identity events a visit produced ~5-8 rows (a couple of section views,
 * maybe an offer click, the odd error). The always-on click + section-visibility
 * stream adds roughly 10-50 rows per visitor-minute; at ~30/min over a ~2 minute
 * engaged session that is ~60 rows per visit — about 10x the old volume. At a
 * modelled 200 sessions/day (~12k rows/day), 170_000 rows covers the full
 * `DEFAULT_SIGNAL_RETENTION_MS` window (14 days) with headroom, so a consumer
 * that's down for the entire retention window still catches up without gaps.
 * Cost is bounded — ~350 bytes of serialised row, so ~60 MB at a full 170_000
 * in the default memory driver. That is an average, not a limit: the row cap
 * counts rows, so the byte budget below is what holds the line when a row is
 * fat. It allows 512 B a row (~87 MB), a little over the biggest ordinary row
 * (a `page_request` with a long User-Agent, ~520 B), so normal traffic reaches
 * the row cap first and only fat rows reach the budget. Set `NUXT_SIGNAL_STORE_DIR` (see `server/plugins/signal-storage.ts`)
 * to mount `signals` onto disk instead — e.g. a Railway Volume — so the buffer
 * survives a restart.
 */
export const DEFAULT_SIGNAL_CAPACITY = 170_000
/** What one row is allowed to cost against the byte budget — see above. */
const ROW_BYTES_ALLOWANCE = 512
export const DEFAULT_SIGNAL_MAX_BYTES = DEFAULT_SIGNAL_CAPACITY * ROW_BYTES_ALLOWANCE
/** Raised with the buffer: a consumer catching up over a 10x deeper buffer pages half as often. */
export const MAX_EXPORT_LIMIT = 2000
/**
 * Time-based retention, independent of the capacity cap: a row older than this
 * is pruned even if the buffer is nowhere near full (a quiet site would
 * otherwise hold rows indefinitely). 14 days matches the epic's retention
 * promise (product-validator-ev2).
 */
export const DEFAULT_SIGNAL_RETENTION_MS = 14 * 24 * 60 * 60 * 1000
/** `used / capacity` at which a `quota_low` warning row is appended once (edge-triggered). */
const NEAR_CAPACITY_RATIO = 0.9

const META_KEY = 'meta'
const rowKey = (seq: number) => `row:${seq}`
const DAY_MS = 24 * 60 * 60 * 1000

const log = consola.withTag('foundry')

interface StoredMeta {
  head?: number
  oldest?: number
  epoch?: string
  bytes?: number
}

/** A row's size against the byte budget: its serialised length, which is what the driver stores. */
const rowBytes = (row: SignalRow) => JSON.stringify(row).length

export interface SignalBufferOptions {
  capacity?: number
  /** Oldest rows are evicted once the buffered rows serialise to more than this, whatever the row count. */
  maxBytes?: number
  /** Rows older than this are pruned on append, regardless of capacity. */
  retentionMs?: number
  /**
   * Which unstorage driver backs this buffer — reported verbatim in the export
   * `meta` and `/api/_health`. The buffer cannot tell by itself (the Nitro
   * `signals` mount is a prefixed view of the root storage); the singleton
   * reads it off the mount. Defaults to `'memory'`.
   */
  driver?: string
}

export interface SignalReadResult {
  rows: SignalRow[]
  cursor: number
}

export interface SignalBufferUsage {
  used: number
  capacity: number
}

export interface SignalBufferSnapshot {
  epoch: string
  meta: SignalStoreMeta
}

export interface SignalBuffer {
  append: (input: SignalInput) => Promise<SignalRow>
  read: (sinceSeq?: number, limit?: number) => Promise<SignalReadResult>
  /** Live row count vs capacity — used by the singleton to decide when to warn. */
  usage: () => Promise<SignalBufferUsage>
  /** Epoch + lineage/health numbers for the export. Reads at most `meta` and the oldest row. */
  snapshot: () => Promise<SignalBufferSnapshot>
  /** Driver + epoch only — one `meta` read the first time, none after. Cheap enough for `/api/_health`. */
  identity: () => Promise<{ driver: string, epoch: string }>
  capacity: number
}

/**
 * Capped, time-retained ring buffer over an unstorage driver (memory by
 * default — `server/plugins/signal-storage.ts` mounts `signals` onto disk via
 * `NUXT_SIGNAL_STORE_DIR` so it survives restarts). `seq` is the cursor.
 *
 * Three eviction rules, all enforced on every append and merged into one
 * `oldest` cursor (persisted in `meta` alongside `head` so both survive a
 * restart): the hard `capacity` cap, `retentionMs` — a row older than the
 * window is pruned even when the buffer is far from full — and the `maxBytes`
 * budget, which evicts oldest-first when the rows kept are too big in total.
 *
 * `meta` also carries the buffer's `epoch`: an id minted once, when the storage
 * has none, and kept for as long as the storage keeps `meta`. `seq` restarts at
 * 1 whenever the storage is empty (every boot on the memory driver), so a seq
 * only means something together with the epoch it was issued under.
 */
export function createSignalBuffer(
  storage: Storage,
  options: SignalBufferOptions = {},
): SignalBuffer {
  const capacity = Math.max(1, options.capacity ?? DEFAULT_SIGNAL_CAPACITY)
  const retentionMs = Math.max(0, options.retentionMs ?? DEFAULT_SIGNAL_RETENTION_MS)
  const maxBytes = Math.max(1, options.maxBytes ?? DEFAULT_SIGNAL_MAX_BYTES)
  const driver = options.driver ?? 'memory'

  let head = 0
  let oldest = 1
  let epoch = ''
  // Serialised size of the rows between `oldest` and `head`.
  let bytes = 0
  let evicted = 0
  // One shared load, so concurrent first callers (an append racing a health
  // check) cannot each mint a different epoch.
  let loading: Promise<void> | null = null
  // Serialises appends so `seq` stays monotonic under concurrent requests.
  let tail: Promise<unknown> = Promise.resolve()

  const loadMeta = (): Promise<void> => {
    loading ??= (async () => {
      const meta = await storage.getItem<StoredMeta>(META_KEY)
      head = Number(meta?.head) || 0
      oldest = Number(meta?.oldest) || 1

      // A crash between a row's write and the `meta` write that follows it
      // leaves rows past the persisted head. Re-issuing those seqs would hand a
      // consumer that already pulled them a second, different row under the
      // same cursor — skip past them instead.
      while (await storage.hasItem(rowKey(head + 1))) head++

      // A store from before the budget has no byte count: price its rows at the
      // allowance rather than reading every one back at boot.
      const savedBytes = Number(meta?.bytes)
      bytes = Number.isFinite(savedBytes) ? savedBytes : Math.max(0, head - oldest + 1) * ROW_BYTES_ALLOWANCE

      const stored = typeof meta?.epoch === 'string' && meta.epoch ? meta.epoch : ''
      epoch = stored || crypto.randomUUID()
      if (!stored) {
        // Persist right away: a fs-backed buffer that is read (health, export)
        // but not yet appended to must not change epoch on the next restart.
        await storage.setItem(META_KEY, { head, oldest, epoch, bytes }).catch((error) => {
          log.warn(`signal buffer could not persist its epoch: ${String(error?.message ?? error)}`)
        })
      }
    })().catch((error) => {
      loading = null
      throw error
    })
    return loading
  }

  /**
   * Advance the `oldest` cursor forward, removing everything it passes: first
   * unconditionally up to the hard capacity floor, then — only while
   * `retentionMs` is enabled — while the next row in line is older than the
   * cutoff, then while the rows kept outweigh the byte budget (never the newest
   * row, so an over-budget row alone still stands). Rows are appended in
   * roughly chronological order, so a single forward walk (not a full scan) is
   * enough to find the retained window.
   *
   * Scoped to exact `row:<seq>` keys only — never `storage.clear()` or a
   * prefix sweep. The `signals` mount also carries other keys (`meta`, and
   * the identity branch's `visitor-salt`); a blanket clear would take those
   * out too.
   */
  const prune = async (capacityFloor: number, currentHead: number) => {
    let cursor = oldest

    // Drop one row and credit its size back to the budget. The size comes from
    // the stored row itself, so it holds across a restart on a disk-backed store.
    const evict = async (seq: number, known?: SignalRow) => {
      const row = known ?? await storage.getItem<SignalRow>(rowKey(seq))
      if (row) bytes = Math.max(0, bytes - rowBytes(row))
      await storage.removeItem(rowKey(seq))
      evicted++
    }

    while (cursor < capacityFloor) {
      await evict(cursor)
      cursor++
    }

    if (retentionMs > 0) {
      const cutoff = Date.now() - retentionMs
      while (cursor <= currentHead) {
        const candidate = await storage.getItem<SignalRow>(rowKey(cursor))
        if (!candidate) {
          cursor++
          continue
        }
        if (candidate.ts >= cutoff) break
        await evict(cursor, candidate)
        cursor++
      }
    }

    while (bytes > maxBytes && cursor < currentHead) {
      await evict(cursor)
      cursor++
    }

    oldest = cursor
  }

  const writeRow = async (input: SignalInput): Promise<SignalRow> => {
    await loadMeta()
    const seq = head + 1

    const row: SignalRow = {
      ...input,
      id: input.id || crypto.randomUUID(),
      ts: input.ts ?? Date.now(),
      site: input.site ?? '',
      seq,
    }

    // `head` moves only once the row is stored. Advancing it first meant a
    // failed write still consumed the seq, and every later append wrote past a
    // hole that no consumer could ever fill.
    await storage.setItem(rowKey(seq), row)
    head = seq
    bytes += rowBytes(row)

    // The row is durable from here on. Housekeeping failing must not turn a
    // stored row into a rejected append: log it and let the next append retry.
    try {
      await prune(Math.max(1, seq - capacity + 1), seq)
      await storage.setItem(META_KEY, { head, oldest, epoch, bytes })
    }
    catch (error) {
      log.warn(`signal buffer housekeeping failed after seq ${seq}: ${String((error as Error)?.message ?? error)}`)
    }

    return row
  }

  const read = async (sinceSeq = 0, limit = 100): Promise<SignalReadResult> => {
    await loadMeta()
    const current = head
    const max = Math.min(Math.max(1, Math.trunc(limit) || 1), MAX_EXPORT_LIMIT)
    const from = Math.max(Math.trunc(sinceSeq) + 1, oldest)

    const rows: SignalRow[] = []
    for (let seq = from; seq <= current && rows.length < max; seq++) {
      const row = await storage.getItem<SignalRow>(rowKey(seq))
      if (row) rows.push(row)
    }

    const last = rows.at(-1)
    return {
      rows,
      cursor: last ? last.seq : Math.min(Math.max(0, Math.trunc(sinceSeq)), current),
    }
  }

  const usage = async (): Promise<SignalBufferUsage> => {
    await loadMeta()
    return { used: Math.max(0, head - oldest + 1), capacity }
  }

  const snapshot = async (): Promise<SignalBufferSnapshot> => {
    await loadMeta()
    const rows = Math.max(0, head - oldest + 1)
    const oldestRow = rows ? await storage.getItem<SignalRow>(rowKey(oldest)) : null

    return {
      epoch,
      meta: {
        driver,
        rows,
        headSeq: head,
        oldestSeq: rows ? oldest : null,
        oldestTs: oldestRow?.ts ?? null,
        capacity,
        retentionDays: retentionMs / DAY_MS,
        evictedSinceBoot: evicted,
      },
    }
  }

  const identity = async () => {
    await loadMeta()
    return { driver, epoch }
  }

  return {
    // Chain every append onto the queue so callers can fire-and-forget.
    append: (input) => {
      const next = tail.then(() => writeRow(input))
      tail = next.catch(() => {})
      return next
    },
    read,
    usage,
    snapshot,
    identity,
    capacity,
  }
}

// === Nitro-bound singleton ===

let buffer: SignalBuffer | null = null
let salts: SaltKeeper | null = null
// Edge-triggered: one `quota_low` row per crossing into the danger zone, not
// one per append while it stays there. Lives here (not in `createSignalBuffer`)
// so the pure ring-buffer unit tests — several of which use a tiny capacity on
// purpose, to exercise wraparound — never trip it and get a surprise extra row.
let warnedNearCapacity = false

/** Name of the unstorage driver the `signals` mount resolved to (`'fs'` when `signal-storage.ts` mounted a volume). */
function signalDriverName(): string {
  return useStorage().getMount('signals').driver.name || 'memory'
}

function getSignalBuffer(): SignalBuffer {
  if (!buffer) {
    const capacity = Number(
      (useRuntimeConfig().signals as { capacity?: number } | undefined)?.capacity,
    )
    buffer = createSignalBuffer(useStorage('signals'), {
      capacity: capacity || DEFAULT_SIGNAL_CAPACITY,
      driver: signalDriverName(),
    })
  }
  return buffer
}

/** Epoch + lineage numbers for `GET /api/_signals/export` (token-gated). */
export function readSignalSnapshot(): Promise<SignalBufferSnapshot> {
  return getSignalBuffer().snapshot()
}

/**
 * Driver + epoch for the unauthenticated `/api/_health`. At most one `meta`
 * read, and none after the first: it never scans rows and carries no counts.
 */
export function readSignalIdentity(): Promise<{ driver: string, epoch: string }> {
  return getSignalBuffer().identity()
}

/**
 * Row ids are the server's. The client's `trackEvent` id is an event-*type* key
 * (`section_view_<id>`, `hero_view`…), not a unique row id, and the same one
 * arrives on every occurrence — so it can never be the row's identity: a
 * consumer that dedupes on `id` (Polaris does) silently drops every repeat,
 * which is exactly the single-seq holes and shared ids seen in its pulled
 * stores. The claimed value is kept as `data.clientId`; `appendSignal` mints a
 * fresh `id` in the buffer.
 */
export function withServerRowId(input: SignalInput): SignalInput {
  const { id: clientId, ...rest } = input
  if (!clientId) return rest
  return { ...rest, data: { ...rest.data, clientId } }
}

/**
 * After every append, check whether the live buffer just crossed
 * `NEAR_CAPACITY_RATIO` and, if so, append one `quota_low` warning row.
 * Fire-and-forget and re-entrant-safe: the warning row is itself an append,
 * which re-runs this check, but the latch is set before that recursive call
 * starts, so it sees itself already warned and returns without looping.
 */
async function warnIfNearCapacity(): Promise<void> {
  const { used, capacity } = await getSignalBuffer().usage()
  const ratio = used / capacity

  if (ratio < NEAR_CAPACITY_RATIO) {
    warnedNearCapacity = false
    return
  }
  if (warnedNearCapacity) return

  warnedNearCapacity = true
  await appendSignal({
    kind: 'log',
    severity: 'warning',
    name: 'quota_low',
    data: { used, capacity, ratio: Number(ratio.toFixed(3)) },
  })
}

/** `runtimeConfig.public.siteId`, falling back to the request host. */
export function resolveSite(event?: H3Event): string {
  const configured = useRuntimeConfig(event).public.siteId as string | undefined
  if (configured) return configured
  return (event && getRequestHost(event)) || 'unknown'
}

/**
 * `SignalRow.env` for this append. `import.meta.dev` is the default signal;
 * `runtimeConfig.public.signalEnv` (`NUXT_PUBLIC_SIGNAL_ENV`) is the explicit
 * override — see `resolveSignalEnv()` for the precedence rule.
 */
function resolveEnvMarker(event?: H3Event): 'local' | undefined {
  const configured = useRuntimeConfig(event).public.signalEnv as string | undefined
  return resolveSignalEnv({ isDev: import.meta.dev, configuredEnv: configured })
}

/**
 * `visitor.hash` for this request — see `visitor-hash.ts`. `X-Forwarded-For` is
 * honoured because Railway (and any proxy in front of Nitro) terminates the
 * connection; without it every visitor would hash to the proxy's address.
 * Undefined when there is no request, or no address to hash.
 */
async function resolveVisitorHash(
  site: string,
  userAgent: string | undefined,
  event?: H3Event,
): Promise<string | undefined> {
  const ip = event && getRequestIP(event, { xForwardedFor: true })
  if (!ip) return undefined
  salts ??= createSaltKeeper(useStorage('signals'))
  return hashVisitor({ salt: await salts.current(), site, ip, userAgent })
}

/**
 * The one choke point every capture path funnels through (ingest, webhook,
 * error hook, page_request middleware, mcp middleware) — so `site`, the
 * request-derived visitor fields (`hash`, `country`, `device`, `browser`, `os`) and the
 * `env: 'local'` debug marker are stamped exactly once, here, rather than at
 * each call site. Caller-supplied values for those visitor fields are never
 * trusted: they are replaced from the request, or dropped when there is none.
 * The same goes for `id` — see `withServerRowId()`.
 */
export async function appendSignal(input: SignalInput, event?: H3Event): Promise<SignalRow> {
  const { visitor: claimed, ...row } = withServerRowId(input)
  const env = row.env ?? resolveEnvMarker(event)
  const site = row.site || resolveSite(event)
  const { hash: _h, country: _c, device: _d, browser: _b, os: _o, ...visitor } = claimed ?? {}
  const userAgent = event ? getHeader(event, 'user-agent') : undefined
  const hash = await resolveVisitorHash(site, userAgent, event)
  const country = event ? readCountry(getHeader(event, COUNTRY_HEADER)) : undefined
  const stamped: SignalVisitor = {
    ...visitor,
    ...(hash ? { hash } : {}),
    ...(country ? { country } : {}),
    ...describeDevice(userAgent),
  }

  const appended = getSignalBuffer().append({
    ...row,
    site,
    ...(Object.keys(stamped).length ? { visitor: stamped } : {}),
    ...(env ? { env } : {}),
  })
  // Never let the capacity check slow down or fail the caller's own append.
  void appended.then(() => warnIfNearCapacity()).catch(() => {})
  return appended
}

export function readSignals(sinceSeq = 0, limit = 100): Promise<SignalReadResult> {
  return getSignalBuffer().read(sinceSeq, limit)
}
