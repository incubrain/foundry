// Blog-enabled consumer for test/e2e/blog-liveness.e2e.spec.ts. Built for
// production by the spec (never `nuxt dev`): the routing, prerender output and
// cold DB import under test only exist in a real build.
export default defineNuxtConfig({
  extends: ['@incubrain/foundry'],
  foundry: { blog: { enabled: true } },
})
