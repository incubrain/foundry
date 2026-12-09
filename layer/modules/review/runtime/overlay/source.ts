// Where an element was written, read from vite-plugin-vue-tracer's global store (Nuxt DevTools registers the plugin in dev).
// An element rendered inside a vendor component (UButton, a Prose* renderer…) resolves to where that component was
// USED — the line an agent can actually edit — not to the vendor's own template.
type Pos = [file: string, line: number, col: number]
interface Tracer { vnodeToPos: WeakMap<object, Pos> }
interface VNodeLike { props?: object | null }
interface Instance { vnode: VNodeLike, parent: Instance | null, type?: { __file?: string } }
type Traced = Element & { __vnode?: VNodeLike, __vueParentComponent?: Instance }

const store = () => (globalThis as { __vue_tracer__?: Tracer }).__vue_tracer__

/** Not ours to edit: another package (the Foundry layer excepted) or Nuxt's generated `.nuxt` files. */
const vendor = (file: string) => /\/\.nuxt\//.test(file) || (/\/node_modules\//.test(file) && !/\/node_modules\/@incubrain\/foundry\//.test(file))

/** Repo-relative when the file is under the Nuxt root; layer files read `@incubrain/foundry/app/…`. */
export function relativeFile(file: string, root?: string): string {
  if (root && file.startsWith(root)) return file.slice(root.length).replace(/^\//, '')
  return file.replace(/^.*\/node_modules\//, '')
}

/** `file:line` of the nearest ancestor-or-self whose template the tracer recorded, and how many parents up that was. */
export function resolveSource(el: Element, root?: string): { source: string, hops: number } | null {
  const tracer = store()
  if (!tracer) return null
  const at = (vnode?: VNodeLike) => (vnode?.props ? tracer.vnodeToPos.get(vnode.props) : undefined)
  const found = (pos: Pos, hops: number) => ({ source: `${relativeFile(pos[0], root)}:${pos[1]}`.slice(-200), hops })
  let hops = 0
  for (let node = el as Traced | null; node; node = node.parentElement as Traced | null, hops++) {
    const own = at(node.__vnode)
    if (own && !vendor(own[0])) return found(own, hops)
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
