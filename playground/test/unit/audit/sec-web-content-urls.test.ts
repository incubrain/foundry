// @vitest-environment nuxt
// sec-web audit: content-supplied URLs reach `href` without the scheme check
// @nuxtjs/mdc applies to `href`/`src` attributes.
//
// @nuxtjs/mdc strips `javascript:` only from attributes literally named `href`
// or `src` (parser/utils/props.js validateProp). Layer components that take a
// URL under any other prop name — FeatureGrid `features[].to`, CaseStudy
// `sourceUrl` / `client.website`, and the globally registered UButton `to`
// (the layer's `components:extend` hook makes UButton global, so content can
// write `:u-button{to="javascript:..."}`) — render it straight into `<a href>`.
// Verified end-to-end on a built fixture: clicking the rendered UButton and
// FeatureGrid links ran the script after hydration.
import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { parseMarkdown } from '@nuxtjs/mdc/runtime'
import FeatureGrid from '@incubrain/foundry/app/components/content/FeatureGrid.vue'
import CaseStudy from '@incubrain/foundry/app/components/content/CaseStudy.vue'

const JS = 'javascript:alert(document.domain)'

const scriptHrefs = (html: string) =>
  [...html.matchAll(/(?:href|cite)="(javascript:[^"]*)"/gi)].map(m => m[1])

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const findNode = (node: any, tag: string): any => {
  if (node?.tag === tag) return node
  for (const child of node?.children ?? []) {
    const hit = findNode(child, tag)
    if (hit) return hit
  }
  return null
}

describe('sec-web: MDC sanitiser coverage (upstream behaviour the layer relies on)', () => {
  it('strips javascript: from a plain markdown link (href is checked)', async () => {
    const { body } = await parseMarkdown(`[x](${JS})`)
    expect(findNode(body, 'a')?.props?.href).toBeUndefined()
  })

  it('leaves javascript: in a component prop not named href/src (to, source-url)', async () => {
    const { body } = await parseMarkdown(
      `:u-button{to="${JS}" label="x"}\n\n::case-study{source-url="${JS}" quote="q"}\n::\n`,
    )
    expect(findNode(body, 'u-button')?.props?.to).toBe(JS)
    expect(findNode(body, 'case-study')?.props?.['source-url']).toBe(JS)
  })
})

describe('sec-web: layer components render content URLs without a scheme check', () => {
  // audit: SECW-1 content URL props render javascript: hrefs — remove .fails when fixed
  it.fails('FeatureGrid does not render a javascript: href from features[].to', async () => {
    const wrapper = await mountSuspended(FeatureGrid, {
      props: { features: [{ title: 'f', description: 'd', icon: 'i-lucide-x', to: JS }] },
    })
    expect(scriptHrefs(wrapper.html())).toEqual([])
  })

  // audit: SECW-1 content URL props render javascript: hrefs — remove .fails when fixed
  it.fails('CaseStudy does not render a javascript: href from sourceUrl / client.website', async () => {
    const wrapper = await mountSuspended(CaseStudy, {
      props: {
        client: { name: 'n', role: 'r', website: JS },
        quote: 'q',
        sourceUrl: JS,
      },
    })
    expect(scriptHrefs(wrapper.html())).toEqual([])
  })
})
