// @vitest-environment node
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { compileScript, parse } from '@vue/compiler-sfc'
import { describe, it, expect } from 'vitest'

// nuxt-og-image passes a template only the props it finds the way this test
// does (extractPropNamesFromVue): script-setup bindings typed 'props'. A local
// named after a prop turns that binding into a setup ref, the prop is dropped,
// and every card renders the default text (product-validator-2su.15).
const propNames = (file: string) => {
  const { descriptor } = parse(readFileSync(file, 'utf8'))
  const { bindings = {} } = compileScript(descriptor, { id: 'prop-extract' })
  return Object.entries(bindings).filter(([, type]) => type === 'props').map(([name]) => name).sort()
}

const require = createRequire(import.meta.url)
const template = require.resolve('@incubrain/foundry/app/components/OgImage/OgImageLanding.satori.vue')

describe('OgImageLanding props', () => {
  it('exposes title, description and headline as props', () => {
    expect(propNames(template)).toEqual(['description', 'headline', 'title'])
  })

  it('catches a shadowing local (the 0.10.0 bug)', () => {
    const shadowed = readFileSync(template, 'utf8').replace('const shownTitle', 'const title')
    const { descriptor } = parse(shadowed)
    const { bindings = {} } = compileScript(descriptor, { id: 'prop-extract' })
    expect(bindings.title).not.toBe('props')
  })
})
