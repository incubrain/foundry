// Rich-text HTML -> Nuxt Content's minimark body, so a source's post renders through the
// same ContentRenderer and Prose components as a Markdown post did, and the raw-Markdown
// route can stringify it. Lifted from drewmacgibbon.com layers/payload/server/utils/cms-html.ts
// (itself from AstronEra's app/utils/cms-html.ts); parsing and heading ids unchanged.
import { compressTree } from '@nuxt/content/runtime'
import { ELEMENT_NODE, parse, TEXT_NODE, type Node as HtmlNode } from 'ultrahtml'
import { isSafeAttribute, UNSAFE_ELEMENTS } from './safe'

interface MdcNode {
  type: 'element' | 'text'
  tag?: string
  props?: Record<string, unknown>
  value?: string
  children?: MdcNode[]
}

/** Inline blocks (`data-payload-block` placeholders) this site can render. */
const INLINE_BLOCKS: Record<string, (p: Record<string, unknown>) => MdcNode> = {
  separator: () => ({ type: 'element', tag: 'hr', props: {}, children: [] }),
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ' }

/** ultrahtml keeps entities encoded in both text and attribute values. */
function decodeEntities(s: string): string {
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1))
      return Number.isFinite(n) ? String.fromCodePoint(n) : match
    }
    return NAMED[code.toLowerCase()] ?? match
  })
}

// Payload's HTML converters add presentation attributes Markdown never has; dropping
// them keeps the rendered DOM the same as the Markdown post's.
const DROP: Record<string, string[]> = {
  ul: ['class'], ol: ['class'], li: ['class', 'style', 'value'], img: ['width', 'height'], p: ['class', 'style'],
}

const textOf = (n: MdcNode): string => n.type === 'text' ? n.value ?? '' : (n.children ?? []).map(textOf).join('')

/**
 * Heading ids as MDC's compiler makes them (github-slugger, then `-+` -> `-`, trimmed,
 * leading digit prefixed `_`), so anchors and ProseH* anchor links match Markdown posts.
 */
function headingSlugger() {
  const seen = new Map<string, number>()
  return (text: string) => {
    let slug = text.toLowerCase().trim()
      .replace(/[^\p{L}\p{N}\s_-]/gu, '')
      .replace(/\s/g, '-')
    const count = seen.get(slug) ?? 0
    seen.set(slug, count + 1)
    if (count) slug = `${slug}-${count}`
    return slug.replace(/-+/g, '-').replace(/^-|-$/g, '').replace(/^(\d)/, '_$1')
  }
}

// Whitespace a converter pretty-printed (it holds a line break) is layout, not text.
const isFormatting = (n: MdcNode) => n.type === 'text' && !n.value?.trim() && /\n/.test(n.value ?? '')

function toMdc(node: HtmlNode, slug: (text: string) => string): MdcNode | null {
  if (node.type === TEXT_NODE) return { type: 'text', value: decodeEntities(node.value) }
  if (node.type !== ELEMENT_NODE) return null
  if (UNSAFE_ELEMENTS.has(node.name.toLowerCase())) return null
  const attrs = Object.fromEntries(
    Object.entries(node.attributes as Record<string, string>)
      .filter(([k]) => !(DROP[node.name] ?? []).includes(k))
      .map(([k, v]) => [k, decodeEntities(v)])
      .filter(([k, v]) => isSafeAttribute(k!, v!)),
  )
  const block = attrs['data-payload-block']
  if (block) {
    const make = INLINE_BLOCKS[block]
    if (!make) {
      console.warn(`[cms] inline block "${block}" has no renderer on this site; dropped`)
      return null
    }
    let props: Record<string, unknown> = {}
    try {
      props = JSON.parse(attrs['data-props'] ?? '{}')
    }
    catch {
      console.warn(`[cms] bad data-props on inline "${block}"`)
    }
    return make(props)
  }
  const element: MdcNode = {
    type: 'element',
    tag: node.name,
    props: attrs,
    children: (node.children as HtmlNode[]).map(c => toMdc(c, slug)).filter((n): n is MdcNode => n !== null && !isFormatting(n)),
  }
  if (/^h[1-6]$/.test(node.name) && !attrs.id) element.props!.id = slug(textOf(element))
  return element
}

/** `content_html` -> `{ type: 'minimark', value }` (what Nuxt Content stores as `body`). */
export function htmlToMinimark(html: string | null | undefined) {
  const slug = headingSlugger()
  const children = (parse(html ?? '').children as HtmlNode[])
    .map(n => toMdc(n, slug))
    .filter((n): n is MdcNode => n !== null && !(n.type === 'text' && !n.value?.trim()))
  return compressTree({ type: 'root', children } as Parameters<typeof compressTree>[0])
}

/** The plain words of a body, for the read-time estimate. */
export function htmlText(html: string | null | undefined): string {
  return decodeEntities((html ?? '').replace(/<img [^>]*?alt="([^"]*)"[^>]*>/g, ' $1 ').replace(/<[^>]+>/g, ' '))
}
