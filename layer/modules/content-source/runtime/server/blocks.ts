// A source page's blocks -> the minimark body Nuxt Content stores for a Markdown page,
// so the catch-all renders a CMS page through the same <ContentRenderer> and the same
// component resolution as `::about-hero{...}` in a .md file (product-validator-0bj.4).
//
// One block becomes one element: the tag is the kebab-case component, the block's fields
// are its props, rich text (`x_html`) and nested blocks become slots. Pure: no Nitro
// auto-imports, so it unit-tests in plain vitest.
import type { ContentBlock, ContentPage } from '../types'
import { BLOCK_COMPONENTS } from '../block-components'
import { htmlToMinimark } from './html'
import { cleanValue, isUnsafeKey, isUnsafeUrlProp } from './safe'

export { BLOCK_COMPONENTS }

type Minimark = string | [string, Record<string, unknown>, ...Minimark[]]

/** Payload bookkeeping that never reaches a component. */
const META = new Set(['id', 'blockName', 'blockType', '_proposed'])

/** Rich-text fields that fill the default slot; any other `x_html` is the named slot `#x`. */
const DEFAULT_SLOT_TEXT = new Set(['body', 'content', 'text', 'quote'])
/** The children of these blocks are the component's default slot, not a named one. */
const SLOT_AS_DEFAULT: Record<string, string> = { pageGrid: 'cards', carousel: 'items' }
/** `blockType.field` -> the slot name the component actually has. */
const SLOT_NAME: Record<string, string> = { 'cta.actions': 'links' }
/** Block fields renamed to the prop the component takes. */
const RENAME: Record<string, string> = { anchorId: 'id', className: 'class' }

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** A Payload media doc: `url` + `filename` + `mimeType`. */
export const isMedia = (v: unknown): v is { url: string, alt?: string | null, width?: number | null, height?: number | null } =>
  isObject(v) && typeof v.url === 'string' && typeof v.filename === 'string' && typeof v.mimeType === 'string'

const isBlock = (v: unknown): v is ContentBlock => isObject(v) && typeof v.blockType === 'string'
const isBlockList = (v: unknown): v is ContentBlock[] => Array.isArray(v) && v.length > 0 && v.every(isBlock)
/** Payload's lexical rich-text JSON (the raw sibling of `x_html`). */
const isLexical = (v: unknown) => isObject(v) && isObject(v.root) && v.root.type === 'root'

export const kebab = (name: string) =>
  name.replace(/([a-z\d])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').replace(/[_\s]+/g, '-').toLowerCase()

export const pascal = (name: string) =>
  name.replace(/(^|[^a-z\d]+)([a-z\d])/gi, (_m, _sep, c: string) => c.toUpperCase())

/** Media -> its url; everything else unchanged. Walks arrays and objects, drops nulls. */
function plain(value: unknown): unknown {
  if (isMedia(value)) return value.url
  if (Array.isArray(value)) return value.map(plain)
  if (isObject(value)) {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => [k, plain(v)]))
  }
  return value
}

/** MDC passes a non-string prop as `:name="<json>"`. */
function setProp(props: Record<string, unknown>, key: string, value: unknown) {
  if (value === null || value === undefined || value === '') return
  if (isUnsafeKey(key) || isUnsafeUrlProp(key, value)) return
  value = cleanValue(value)
  if (typeof value === 'string') props[key] = value
  else props[`:${key}`] = JSON.stringify(value)
}

const slot = (name: string, children: Minimark[]): Minimark => ['template', { [`v-slot:${name}`]: '' }, ...children]

/** The component a block renders as, and the fields that become its props. */
function resolve(block: ContentBlock): { tag: string, fields: Record<string, unknown> } {
  const { blockType } = block
  if (blockType === 'siteComponent') {
    return { tag: kebab(String(block.component ?? '')), fields: isObject(block.props) ? block.props : {} }
  }
  const fields = Object.fromEntries(Object.entries(block).filter(([k]) => !META.has(k)))
  const tag = kebab(BLOCK_COMPONENTS[blockType] ?? pascal(blockType))
  switch (blockType) {
    case 'button': {
      const { link } = block
      return { tag, fields: isObject(link) ? link : {} }
    }
    case 'image': {
      const { image, alt } = block
      return { tag, fields: { src: isMedia(image) ? image.url : image, alt: alt || (isMedia(image) ? image.alt : '') || '', ...(block.className ? { className: block.className } : {}) } }
    }
    case 'videoEmbed':
      return { tag, fields: { src: block.url, ...(block.title ? { title: block.title } : {}) } }
    case 'founderQuote':
      return { tag, fields: { ...fields, avatar: isMedia(fields.avatar) ? fields.avatar.url : fields.avatar } }
    case 'timelineStrip':
      return { tag, fields: { milestones: (Array.isArray(fields.milestones) ? fields.milestones : []).map(m => ({ year: m.year, title: m.title, image: isMedia(m.image) ? m.image.url : m.image })) } }
    case 'logoBar':
      return { tag, fields: { logos: (Array.isArray(fields.logos) ? fields.logos : []).map(l => ({ src: isMedia(l.image) ? l.image.url : l.image, alt: l.alt || (isMedia(l.image) ? l.image.alt : ''), ...(l.to ? { to: l.to } : {}) })) } }
    default:
      return { tag, fields }
  }
}

/** The tags a block may render as: the contract's components, `NuxtImg`, and the site's own `components/content/*`. */
export function allowedTags(siteComponents: Iterable<string> = []): Set<string> {
  return new Set([...Object.values(BLOCK_COMPONENTS), 'NuxtImg', ...siteComponents].map(kebab))
}

function blockNodes(block: ContentBlock, allowed: Set<string>): Minimark[] {
  if (block.blockType === 'prose') return htmlToMinimark(String(block.body_html ?? block.content_html ?? '')).value as Minimark[]
  const { tag, fields } = resolve(block)
  if (!allowed.has(tag)) {
    console.warn(`[cms] block "${block.blockType}" renders as <${tag}>, which this site does not allow; dropped`)
    return []
  }
  const props: Record<string, unknown> = {}
  const main: Minimark[] = []
  const named: Minimark[] = []
  for (const [key, value] of Object.entries(fields)) {
    const rich = key.endsWith('_html') ? key.slice(0, -5) : null
    if (rich && typeof value === 'string') {
      const nodes = htmlToMinimark(value).value as Minimark[]
      if (!nodes.length) continue
      if (DEFAULT_SLOT_TEXT.has(rich)) main.push(...nodes)
      else named.push(slot(rich, nodes))
    }
    else if (isLexical(value)) continue
    else if (isBlockList(value)) {
      const children = value.flatMap(b => blockNodes(b, allowed))
      if (key === 'content' || SLOT_AS_DEFAULT[block.blockType] === key) main.push(...children)
      else named.push(slot(SLOT_NAME[`${block.blockType}.${key}`] ?? key, children))
    }
    else if (block.blockType === 'pageCard' && key === 'image' && isMedia(value)) {
      main.push(['nuxt-img', Object.fromEntries(Object.entries({ src: value.url, alt: value.alt ?? '', width: value.width, height: value.height }).filter(([, v]) => v != null))])
    }
    else setProp(props, RENAME[key] ?? key, plain(value))
  }
  return [[tag, props, ...main, ...named]]
}

/** A page's blocks as the `{ type: 'minimark', value }` body of a Nuxt Content document. */
export function blocksToMinimark(blocks: ContentBlock[] | null | undefined, siteComponents: Iterable<string> = []) {
  const allowed = allowedTags(siteComponents)
  return { type: 'minimark' as const, value: (blocks ?? []).flatMap(b => blockNodes(b, allowed)) }
}

/** The Nuxt Content document shape the catch-all renders, built from a source page. */
export function pageToDoc(page: ContentPage, siteComponents: Iterable<string> = []) {
  return {
    path: page.path,
    title: page.title,
    description: page.description,
    hero: page.hero ?? false,
    seo: page.seo,
    appLayout: page.appLayout,
    body: blocksToMinimark(page.blocks, siteComponents),
  }
}
