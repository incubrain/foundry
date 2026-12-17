export interface SketchExample {
  name: string
  line: string
  colour: string
  tail: string
  pages: string[]
}

export interface SketchKind {
  id: string
  long: string
  short: string
  example: SketchExample
}

export interface SketchSetup {
  kinds: SketchKind[]
  emptyHost: string
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const stop = (s: string) => (/[.!?…।]$/.test(s) ? s : `${s}.`)
const cut = (s: string, n: number) => {
  if (s.length <= n) return s
  const t = s.slice(0, n)
  const i = t.lastIndexOf(' ')
  return `${(i > n * 0.5 ? t.slice(0, i) : t).replace(/[\s,;:.]+$/, '')}…`
}
const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036F]/g, '').normalize('NFC')
  .replace(/[^\p{L}\p{N}\p{M}]+/gu, '').slice(0, 40)
const pagePath = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-')
const letters = (name: string) => name.split(' ').filter(w => /[\p{L}\p{N}]/u.test(w))
  .map(w => [...w.replace(/^[^\p{L}\p{N}]+/u, '')][0] ?? '')

/**
 * The reader's sketch: what they typed and picked in the try-it, with the example
 * words standing in until they do. The try-it registers the kinds (their words live
 * in content/pages/index.md); the action parts, "yours to change" and "start lean"
 * come after it on the page and draw from the same state.
 */
export function useSketch(setup?: SketchSetup) {
  const words = useState<SketchSetup>('sketch-words', () => setup ?? { kinds: [], emptyHost: '' })
  const input = useState('sketch-input', () => ({ kind: setup?.kinds[0]?.id ?? '', name: '', line: '', hex: '' }))

  const kind = computed(() => words.value.kinds.find(k => k.id === input.value.kind) ?? words.value.kinds[0])
  const example = computed(() => kind.value?.example)
  const name = computed(() => clean(input.value.name) || example.value?.name || '')
  const line = computed(() => clean(input.value.line) || example.value?.line || '')
  const hex = computed(() => input.value.hex || example.value?.colour || '#46DB50')
  const initials = computed(() => {
    const all = letters(name.value)
    const first = (all[0] || [...name.value][0] || '').toUpperCase()
    return { one: first, two: first + (all.length > 1 ? all.at(-1)!.toUpperCase() : '') }
  })
  const pages = computed(() => (example.value?.pages ?? []).map(title => ({ title, path: pagePath(title) })))

  return reactive({
    input,
    kinds: computed(() => words.value.kinds),
    example,
    name,
    line,
    hex,
    initials,
    pages,
    host: computed(() => (slug(name.value) ? `${slug(name.value)}.com` : words.value.emptyHost)),
    lineStop: computed(() => stop(line.value)),
    lineShort: computed(() => cut(line.value.replace(/[.।]$/, ''), Math.max(24, 62 - name.value.length))),
    tail: computed(() => example.value?.tail ?? ''),
    nameRow: computed(() => Array.from({ length: Math.ceil(26 / (name.value.length + 1)) }, () => name.value).join(' ')),
    kindClass: computed(() => `is-${input.value.kind}${line.value.length > 60 ? ' long' : ''}`),
    vars: computed(() => palette(hex.value)),
  })
}
