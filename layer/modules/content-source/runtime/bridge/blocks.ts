// The top-level blocks of a minimark body, as the CMS counts them. Pure.

export type MiniNode = string | [tag: string | null, props: Record<string, unknown> | null, ...children: MiniNode[]]
export interface MiniBody { type: string, value: MiniNode[] }
export type BlockKind = 'h2' | 'h3' | 'p' | 'quote' | 'list' | 'picture' | 'other'
export interface Block {
  kind: BlockKind
  text: string
  /** Where the block sits in `body.value`. */
  index: number
}

/** Runs of whitespace (non-breaking spaces too) become one space; ends trimmed. */
export const collapse = (text: string) => text.replace(/\s+/g, ' ').trim()

// Elements whose words never run into their neighbours'.
const APART = /^(?:p|li|ul|ol|br|div|figure|figcaption|table|tr|td|th|blockquote|pre|h[1-6])$/

const textOf = (node: MiniNode): string => {
  if (typeof node === 'string') return node
  const [tag, , ...children] = node
  if (tag === null) return '' // a comment
  const text = children.map(textOf).join('')
  return APART.test(tag) ? ` ${text} ` : text
}

const KINDS: Record<string, BlockKind> = { h2: 'h2', h3: 'h3', p: 'p', blockquote: 'quote', ul: 'list', ol: 'list' }
const PICTURE = /^(?:figure|img|picture|video)$/

function kindOf(node: Exclude<MiniNode, string>, text: string): BlockKind {
  const [tag, , ...children] = node
  if (PICTURE.test(tag ?? '')) return 'picture'
  if (tag === 'p' && !text && children.some(c => Array.isArray(c) && PICTURE.test(c[0] ?? ''))) return 'picture'
  return KINDS[tag ?? ''] ?? 'other'
}

/** The elements of a body, one per block the page draws, in order. */
export function blocksOf(body: unknown): Block[] {
  return ((body as MiniBody | undefined)?.value ?? []).flatMap((node, index) => {
    if (typeof node === 'string' || node[0] === null) return []
    const words = collapse(textOf(node))
    const kind = kindOf(node, words)
    // A picture has no words of its own (its caption is not one the CMS counts).
    return [{ kind, text: kind === 'picture' ? '' : words, index }]
  })
}

/** The one block whose whole text is `after`; undefined when none, or more than one, is. */
export function matchBlock(blocks: Block[], after: string): Block | undefined {
  const wanted = collapse(after)
  const found = wanted ? blocks.filter(b => b.text === wanted) : []
  return found.length === 1 ? found[0] : undefined
}
