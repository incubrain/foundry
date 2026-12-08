// Blog-enabled consumer for test/e2e/blog-liveness.e2e.spec.ts. Built for
// production by the spec (never `nuxt dev`): the routing, prerender output and
// content-source reads under test only exist in a real build. Posts come from
// content.fixture.json (the no-CMS fixture source).
export default defineNuxtConfig({
  extends: ['@incubrain/foundry'],
  foundry: { blog: { enabled: true }, content: { source: 'fixture' } },
})
