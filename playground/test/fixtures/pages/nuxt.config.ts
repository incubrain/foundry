// Pages-from-the-content-source consumer for test/e2e/content-pages.e2e.spec.ts. Built for
// production by the spec. Pages come from content.fixture.json (the no-CMS fixture
// source) first; content/pages/*.md is the fallback, so a site can move page by page.
export default defineNuxtConfig({
  extends: ['@incubrain/foundry'],
  foundry: { content: { source: 'fixture', pages: true } },
})
