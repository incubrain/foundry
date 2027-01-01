// Finding words in drawn text. Pure.
import { collapse } from './blocks'

// A sentence ends at . ! ? or … (with any closing quote or bracket) before a space or the end.
const END = /[.!?\u2026]+["'\u201D\u2019)\]]*(?=\s|$)/g

/** The sentence of `text` that holds the character at `offset`. */
export function sentenceAt(text: string, offset: number): string {
  let start = 0
  for (const match of text.matchAll(END)) {
    const end = match.index + match[0].length
    if (offset < end) return collapse(text.slice(start, end))
    start = end
  }
  // Past the last full stop: the unfinished tail, or the last sentence when there is none.
  return collapse(text.slice(start)) || (start ? sentenceAt(text, start - 1) : '')
}

/** A place in a list of text pieces: which piece, and how far into it. */
export type Point = [piece: number, offset: number]

/**
 * Where `quote` sits across consecutive text pieces (a block's text nodes), whatever the
 * whitespace between or inside them. Null when it is not there.
 */
export function findSpan(pieces: string[], quote: string): { start: Point, end: Point } | null {
  const needle = quote.replace(/\s+/g, '')
  const points: Point[] = []
  let squeezed = ''
  pieces.forEach((piece, i) => {
    for (let at = 0; at < piece.length; at++) {
      if (/\s/.test(piece[at]!)) continue
      squeezed += piece[at]
      points.push([i, at])
    }
  })
  const from = needle ? squeezed.indexOf(needle) : -1
  if (from < 0) return null
  const [piece, offset] = points[from + needle.length - 1]!
  return { start: points[from]!, end: [piece, offset + 1] }
}
