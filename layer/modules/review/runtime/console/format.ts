// Pure: console arguments → one line of text for Polaris's Console pane. Never throws.
export const MAX_TEXT = 4000

export function clip(text: string): string {
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text
}

function leaf(x: unknown): string | undefined {
  if (typeof x === 'function') return `[Function ${x.name || 'anonymous'}]`
  if (typeof x === 'symbol') return x.toString()
  if (typeof x === 'bigint') return `${x}n`
  if (x instanceof Error) return x.stack || `${x.name}: ${x.message}`
  if (typeof Node !== 'undefined' && x instanceof Node) return `<${x.nodeName.toLowerCase()}>`
  return undefined
}

/** JSON with cycles → `[Circular]`, and functions, symbols, bigints, errors and DOM nodes named. */
export function safeStringify(value: unknown): string {
  try {
    if (value === undefined) return 'undefined'
    const own = leaf(value)
    if (own !== undefined) return own
    if (typeof value !== 'object' || value === null) return String(value)
    const seen = new WeakSet<object>()
    return JSON.stringify(value, (_key, x: unknown) => {
      const named = leaf(x)
      if (named !== undefined) return named
      if (typeof x === 'object' && x !== null) {
        if (seen.has(x)) return '[Circular]'
        seen.add(x)
      }
      return x
    }) ?? String(value)
  }
  catch {
    try {
      return String(value)
    }
    catch {
      return '[unserializable]'
    }
  }
}

export function formatArg(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Error) return value.stack || `${value.name}: ${value.message}`
  return safeStringify(value)
}

/** Strings as-is, Error → stack, the rest safely stringified; space-joined, clipped to 4000 chars. */
export function formatArgs(args: readonly unknown[]): string {
  return clip(args.map(formatArg).join(' '))
}
