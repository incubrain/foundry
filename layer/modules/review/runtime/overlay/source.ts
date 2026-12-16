// Where an element was written, read from vite-plugin-vue-tracer's global store (Nuxt DevTools registers the plugin in dev).
// An element rendered inside a vendor component (UButton, a Prose* renderer…) resolves to where that component was
// USED — the line an agent can actually edit — not to the vendor's own template.
type Pos = [file: string, line: number, col: number]
interface Tracer { vnodeToPos: WeakMap<object, Pos> }
interface VNodeLike { props?: object | null }
interface Instance {
  vnode: VNodeLike
  parent: Instance | null
  type?: { __file?: string, __name?: string, name?: string }
  props?: Record<string, unknown>
}
type Traced = Element & { __vnode?: VNodeLike, __vueParentComponent?: Instance }

const store = () => (globalThis as { __vue_tracer__?: Tracer }).__vue_tracer__

/** Not ours to edit: another package (the Foundry layer excepted) or Nuxt's generated `.nuxt` files. */
const vendor = (file: string) => /\/\.nuxt\//.test(file) || (/\/node_modules\//.test(file) && !/\/node_modules\/@incubrain\/foundry\//.test(file))

/** Repo-relative when the file is under the Nuxt root; layer files read `@incubrain/foundry/app/…`. */
export function relativeFile(file: string, root?: string): string {
  if (root && file.startsWith(root) && !file.includes('/node_modules/')) return file.slice(root.length).replace(/^\//, '')
  return file.replace(/^.*\/node_modules\//, '')
}

/**
 * The Markdown/YAML file a content renderer is drawing: its `value` is the page document. The `id` is `<collection>/<path>`, and Foundry's
 *  collections are named after their folder (`stem` alone loses `pages/`); a source that keeps its folder says it twice, so one is dropped.
 */
function contentFile(owner: Instance): string | null {
  const doc = owner.props?.value as { id?: unknown, stem?: unknown } | null | undefined
  if (typeof doc?.id !== 'string' || typeof doc.stem !== 'string' || !doc.stem) return null
  const path = doc.id.split('/')
  return `content/${(path[0] === path[1] ? path.slice(1) : path).join('/')}`.slice(-200)
}

const ownFile = (i: Instance) => (i.type?.__file && !vendor(i.type.__file) ? i.type.__file : null)

/** The content file `node` is written in: the renderer is reached before any component of ours. */
function writtenInContent(node: Traced): string | null {
  for (let owner = node.__vueParentComponent ?? null; owner && !ownFile(owner); owner = owner.parent) {
    const file = contentFile(owner)
    if (file) return file
  }
  return null
}

/** No tracer: the content file or the component of ours that drew `el`, without a line. */
function untraced(el: Element, root?: string): { source: string, hops: number } | null {
  for (let i = (el as Traced).__vueParentComponent ?? null; i; i = i.parent) {
    const file = ownFile(i)
    const source = contentFile(i) ?? (file && relativeFile(file, root).slice(-200))
    if (source) return { source, hops: 0 }
  }
  return null
}

/**
 * `file:line` of the nearest ancestor-or-self whose template the tracer recorded, and how many parents up that was.
 *  An element a content page wrote (an MDC block) answers with its content file, never the catch-all page that renders it.
 */
export function resolveSource(el: Element, root?: string): { source: string, hops: number } | null {
  const tracer = store()
  if (!tracer) return untraced(el, root)
  const at = (vnode?: VNodeLike) => (vnode?.props ? tracer.vnodeToPos.get(vnode.props) : undefined)
  const found = (pos: Pos, hops: number) => ({ source: `${relativeFile(pos[0], root)}:${pos[1]}`.slice(-200), hops })
  let hops = 0
  for (let node = el as Traced | null; node; node = node.parentElement as Traced | null, hops++) {
    const own = at(node.__vnode)
    if (own && !vendor(own[0])) return found(own, hops)
    const content = writtenInContent(node)
    if (content) return { source: content, hops }
    if (!own) continue
    for (let owner: Instance | null | undefined = node.__vueParentComponent; owner; owner = owner.parent) {
      const usedAt = at(owner.vnode)
      if (usedAt && !vendor(usedAt[0])) return found(usedAt, hops)
      const file = owner.parent?.type?.__file // no line recorded: at least the SFC that rendered the vendor component
      if (file && !vendor(file)) return { source: relativeFile(file, root).slice(-200), hops }
    }
  }
  return null
}

const CHAIN_MAX = 5
const HOLDS_MAX = 3

/**
 * What renders `el`, nearest first: `app/components/HarmFigures.vue < UPageSection < content/index.md < app/pages/[...slug].vue`.
 *  Our files by path, Nuxt UI by name, framework wrappers left out; it ends at the page.
 */
export function chainOf(el: Element, root?: string): string {
  const out: string[] = []
  for (let i = (el as Traced).__vueParentComponent ?? null; i && out.length < CHAIN_MAX; i = i.parent) {
    const file = ownFile(i)
    const name = i.type?.__name ?? i.type?.name ?? ''
    const step = contentFile(i) ?? (file ? relativeFile(file, root) : /^U[A-Z]/.test(name) ? name : null)
    if (step && out.at(-1) !== step) out.push(step)
    if (file && /\/pages\//.test(file)) break
  }
  return out.join(' < ').slice(0, 500)
}

/** Our components drawn INSIDE `el`, in page order: a section picked whole is often fixed in one of these. */
export function holdsOf(el: Element, root?: string): string {
  const above = new Set<Instance>()
  for (let i = (el as Traced).__vueParentComponent ?? null; i; i = i.parent) above.add(i)
  const files = new Set<string>()
  for (const n of el.querySelectorAll('*')) {
    const i = (n as Traced).__vueParentComponent
    const file = i && !above.has(i) ? ownFile(i) : null
    if (file) files.add(relativeFile(file, root))
    if (files.size === HOLDS_MAX) break
  }
  return [...files].join(', ').slice(0, 300)
}
