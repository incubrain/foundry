// The sketch's colours from one colour. Every pair of text and background worked out
// here reaches 4.5:1, whatever colour the reader picks.

type Rgb = [number, number, number]

const rgb = (hex: string): Rgb => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)) as Rgb
const hexOf = (c: number[]) => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`
const mix = (a: string, b: string, t: number) => {
  const y = rgb(b)
  return hexOf(rgb(a).map((v, i) => v + (y[i]! - v) * t))
}
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m) as [number, number]
  return (x + 0.05) / (y + 0.05)
}
const textOn = (bg: string) => (contrast(bg, '#ffffff') >= 4.5 ? '#ffffff' : contrast(bg, '#0b0d0c') >= 4.6 ? '#0b0d0c' : '#000000')

/** CSS custom properties for a sketch drawn in colour `c` (`#rrggbb`). */
export function palette(c: string): Record<string, string> {
  const tint = mix(c, '#ffffff', 0.9)
  const tint2 = mix(c, '#ffffff', 0.76)
  // Pale colours turn to mud when darkened, so their text is near-black with a little of the colour in it.
  let deep = lum(c) > 0.35 ? mix(c, '#0b0d0c', 0.88) : c
  for (let i = 0; i < 20 && contrast(deep, tint2) < 5.6; i++) deep = mix(deep, '#000000', 0.12)
  const fill = contrast(c, tint) >= 1.35 ? c : deep
  const shade = lum(c) < 0.05 ? mix(c, '#ffffff', 0.16) : mix(c, '#000000', 0.2)
  return {
    '--c': c,
    '--on': textOn(c),
    '--tint': tint,
    '--tint2': tint2,
    '--deep': deep,
    '--fill': fill,
    '--onfill': textOn(fill),
    '--shade': shade,
    '--onshade': textOn(shade),
    '--stage': contrast(c, tint2) >= 2 ? tint2 : deep,
    '--rule': mix(deep, tint, 0.72),
  }
}
