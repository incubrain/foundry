/**
 * A minimark body with every `id` prefixed. The first version is drawn on the same page
 * as today's post, so its heading anchors must not repeat the post's.
 */
export function prefixIds(body: unknown, prefix: string): unknown {
  const walk = (node: unknown): unknown => {
    if (!Array.isArray(node)) return node
    const [tag, props, ...children] = node
    const id = (props as { id?: string } | null)?.id
    return [tag, id ? { ...props as object, id: prefix + id } : props, ...children.map(walk)]
  }
  const { value, ...rest } = body as { value?: unknown[] }
  return { ...rest, value: (value ?? []).map(walk) }
}
