// What CMS content may put on a page. Page blocks (blocks.ts) and rich-text HTML (html.ts)
// share these rules, so an editor (or a leaked editor key) cannot render script, frames,
// event handlers or `javascript:` links. Pure: unit-tested in plain vitest.

/** Values a URL-carrying attribute or prop may start with (after trimming), case-insensitive. */
const SAFE_URL = /^(?:https?:|\/|#|mailto:|tel:)/i
export const isSafeUrl = (value: string) => SAFE_URL.test(value.trim())

/** Props and attributes that carry a URL. */
const URL_KEYS = new Set(['href', 'src', 'to', 'url'])
const NEVER_KEYS = new Set(['style', 'innerhtml', 'textcontent'])

/** `onClick`, `v-html`, `:onX`, `style`, `innerHTML`, `textContent`: never a CMS prop. */
export function isUnsafeKey(key: string): boolean {
  const name = (key.startsWith(':') ? key.slice(1) : key).toLowerCase()
  return name.startsWith('v-') || name.startsWith('on') || name.startsWith(':') || NEVER_KEYS.has(name)
}

const parsed = (value: string) => {
  try {
    return JSON.parse(value)
  }
  catch {
    return value
  }
}

/** True when the key is a URL prop whose string value is not on the allowlist. */
export function isUnsafeUrlProp(key: string, value: unknown): boolean {
  const bound = key.startsWith(':')
  if (!URL_KEYS.has((bound ? key.slice(1) : key).toLowerCase())) return false
  const raw = typeof value === 'string' && bound ? parsed(value) : value
  return typeof raw === 'string' && !isSafeUrl(raw)
}

/** A prop value with unsafe keys and unsafe URLs removed at every depth. */
export function cleanValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cleanValue)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([k, v]) => !isUnsafeKey(k) && !isUnsafeUrlProp(k, v))
      .map(([k, v]) => [k, cleanValue(v)]))
  }
  return value
}

/** Elements dropped with their children from rich text. */
export const UNSAFE_ELEMENTS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'link', 'meta', 'base'])

/** Rich-text attributes: `on*`, `style`, `srcdoc` and unsafe `href`/`src` are dropped. */
export function isSafeAttribute(name: string, value: string): boolean {
  const key = name.toLowerCase()
  if (key.startsWith('on') || key === 'style' || key === 'srcdoc') return false
  if ((key === 'href' || key === 'src') && !isSafeUrl(value)) return false
  return true
}
