// What the card stops at, in order, and the words each stop says. Pure: no DOM, no fetch.
import { fromLogs, type Change, type Thread } from './types'

export type Stop = { id: string, thread: Thread, change?: undefined } | { id: string, change: Change, thread?: undefined }

const doneIn = (t: Thread) => t.root.done_in ?? ''
/** An agent says it is fixed and the operator has not checked it. */
export const isFixed = (t: Thread): boolean => t.root.status === 'resolved' && doneIn(t).startsWith('fix:')
export const isVerified = (t: Thread): boolean => doneIn(t).startsWith('verified:')
/** The operator's own, not fixed yet. */
/** An agent has worked on it, so its element may read differently now. */
export const wasWorkedOn = (t: Thread): boolean => !!t.root.done_in || t.replies.some(r => r.author?.role === 'agent')
export const isOpen = (t: Thread): boolean => t.root.status !== 'resolved' && !isVerified(t)

export const commentStop = (thread: Thread): Stop => ({ id: thread.root.id, thread })
export const changeStop = (change: Change): Stop => ({ id: change.id, change })

const ABOUT = '\n\nThis is about the change: '
/** Iterate on a change leaves a comment of its own, so the agent is told which change it is about. */
export const aboutChange = (note: string, c: Change): string => `${note.trim()}${ABOUT}${c.title} (commit ${c.id.slice(0, 12)})`
const theirs = (text: string) => text.split(ABOUT)[0]!

export interface Words { asked: string[], from: string, changed: string[] }

/** `You asked` + every word of theirs, `What changed` + the agent's last note; a change nobody asked for has only the second. */
export function wordsOf(stop: Stop): Words {
  if (stop.change) return { asked: [], from: '', changed: [stop.change.title, ...stop.change.detail.split('\n')].filter(Boolean) }
  const { root, replies } = stop.thread
  const byAgent = replies.filter(r => r.author?.role === 'agent')
  const asked = [root, ...replies.filter(r => r.author?.role !== 'agent')].map(r => theirs(r.text))
  const changed = isFixed(stop.thread) || isVerified(stop.thread) ? [byAgent.at(-1)?.text ?? 'The agent fixed this and left no note.'] : []
  return { asked, from: fromLogs(root) ? 'From the site’s logs' : 'You asked', changed }
}

const many = (n: number, one: string, more: string) => (n ? `${n} ${n === 1 ? one : more}` : '')

/** `3 look right, 1 to iterate, 2 comments to send`. */
export const summary = (right: number, again: number, added: number): string =>
  [many(right, 'looks right', 'look right'), many(again, 'to iterate', 'to iterate'), many(added, 'comment to send', 'comments to send')].filter(Boolean).join(', ')
