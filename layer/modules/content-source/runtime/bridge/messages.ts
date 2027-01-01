// The messages of the preview bridge, and who may send them. Pure.
import type { Draft } from './draft'

export const BRIDGE = { foundry: 'post-preview', v: 1 } as const

export type ParentMessage
  = | { type: 'hello' }
    | { type: 'show', after: string | null, quote?: string | null }
    | ({ type: 'draft' } & Draft)

const isText = (value: unknown) => typeof value === 'string'
const textOrNull = (value: unknown) => (typeof value === 'string' ? value : null)

/**
 * The parent's message, or null for anything else. It must come from the window that frames
 * the page, from an origin on the list (compared whole, never by prefix).
 */
export function parentMessage(
  event: { data: unknown, origin: string, source: unknown },
  parents: readonly string[],
  parent: unknown,
): ParentMessage | null {
  if (!parent || event.source !== parent || !parents.includes(event.origin)) return null
  const data = event.data as Record<string, unknown> | null
  if (!data || data.foundry !== BRIDGE.foundry || data.v !== BRIDGE.v) return null
  if (data.type === 'hello') return { type: 'hello' }
  if (data.type === 'show') return { type: 'show', after: textOrNull(data.after), quote: textOrNull(data.quote) }
  if (data.type !== 'draft' || !Array.isArray(data.changes)) return null
  return {
    type: 'draft',
    changes: data.changes.filter(c => isText(c?.after) && isText(c?.text))
      .map(c => ({ after: c.after as string, text: c.text as string, replace: c.replace === true })),
    revisedAt: textOrNull(data.revisedAt),
    note: textOrNull(data.note),
    firstNote: textOrNull(data.firstNote),
  }
}
