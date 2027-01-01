// A post as the CMS's `revise` would leave it, drawn from unsaved words. Pure: the post
// passed in is never changed, and words go in as text nodes, never parsed.
import type { BlogPost, BlogRevision } from '../../../blog/runtime/types'
import { blocksOf, matchBlock, type MiniBody, type MiniNode } from './blocks'

export interface Change { after: string, text: string, replace?: boolean }
export interface Draft {
  changes: Change[]
  revisedAt: string | null
  note: string | null
  firstNote: string | null
}

/** The class that marks a new paragraph in the preview. */
export const NEW_CLASS = 'foundry-bridge-new'

// As the CMS writes them: a blank line starts a paragraph, a single newline breaks the line.
function paragraphs(text: string): MiniNode[] {
  const out: string[][] = [[]]
  for (const line of text.replace(/\r\n?|\u2028|\u2029/g, '\n').split('\n')) {
    if (line.trim()) out.at(-1)!.push(line.trim())
    else if (out.at(-1)!.length) out.push([])
  }
  return out.filter(lines => lines.length).map(lines =>
    ['p', { class: NEW_CLASS }, ...lines.flatMap((line, i): MiniNode[] => (i ? [['br', {}], line] : [line]))])
}

/** A replaced paragraph must not take a video or picture with it. */
const holdsMedia = (node: MiniNode): boolean =>
  Array.isArray(node) && (/^(?:img|picture|video|figure|iframe)$/.test(node[0] ?? '') || node.slice(2).some(c => holdsMedia(c as MiniNode)))

/** The body with the changes made, and the `after` texts that found no single block. */
function changeBody(body: unknown, changes: Change[]) {
  const blocks = blocksOf(body)
  const added = new Map<number, MiniNode[]>()
  const replaced = new Set<number>()
  const missing: string[] = []
  for (const { after, text, replace } of changes) {
    const block = matchBlock(blocks, after)
    // Only a paragraph of words can be replaced.
    if (!block || (replace && (block.kind !== 'p' || holdsMedia((body as MiniBody).value[block.index]!)))) {
      missing.push(after)
      continue
    }
    if (replace) replaced.add(block.index)
    added.set(block.index, [...added.get(block.index) ?? [], ...paragraphs(text)])
  }
  const source = body as MiniBody
  const value = source.value.flatMap((node, i) => [...(replaced.has(i) ? [] : [node]), ...added.get(i) ?? []])
  return { body: { ...source, value }, missing }
}

const day = (date: string) => date.slice(0, 10)

/** The rows after today's note: the same day again replaces its note. */
function addRevision(post: BlogPost, date: string, note: string, firstNote: string | null): BlogRevision[] {
  const rows = post.revisions?.length ? post.revisions : [{ date: post.publishAt, note: firstNote ?? '' }]
  const last = rows.at(-1)!
  // The first row stays the first version's, even when answered again on its first day.
  const again = rows.length > 1 && day(last.date) === day(date)
  return again ? [...rows.slice(0, -1), { date: last.date, note }] : [...rows, { date, note }]
}

export function applyDraft(post: BlogPost, draft: Draft): { post: BlogPost, missing: string[] } {
  const { body, missing } = changeBody(post.body, draft.changes)
  const drafted: BlogPost = { ...post, body }
  const { revisedAt } = draft
  const note = draft.note?.trim()
  const firstNote = draft.firstNote?.trim() ?? null
  if (revisedAt) drafted.revisedAt = revisedAt
  if (revisedAt && note) {
    drafted.revisions = addRevision(post, revisedAt, note, firstNote)
    if (!post.revisions?.length) drafted.firstVersion = post.body
  }
  return { post: drafted, missing }
}
