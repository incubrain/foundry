# Glossary — incubrain/foundry

| Term | Aliases | Meaning |
|------|---------|---------|
| Foundry | @incubrain/foundry, content-framework | Nuxt 4 validation layer that wraps a site and streams the full signal of whether it's working — email capture, presales, bookings, errors — so founders prove demand before building product. |
| Incubrain | platform | AI-accessibility platform for Marathi OCR and government document digitization using Foundry. |
| Nuxt | nuxt, vue-framework | Vue 3 meta-framework for SSR and content-driven applications; Foundry's runtime. |
| Nuxt Content | content-collection, cms | Content collection system for managing structured Markdown and YAML as queryable data. |
| Nuxt Studio | studio, headless-cms | Git-backed CMS for live editing Nuxt Content; enables non-developers to modify foundry sites. |
| Schema | validation-schema, type-definition | Declarative specification for content collections; enforces structure and types on pages, faq, team, docs. |
| Composable | hook, reusable-logic | Vue composable function providing reactive data and utilities (e.g., useScrollReveal, useContent). |
| SSR | server-side-rendering | Rendering mode: components execute on server, HTML sent to browser; improves SEO and performance. |
| CSR | client-side-rendering | Rendering mode: components execute in browser after initial HTML load; slower for SEO. |
| SEO | search-engine-optimization | Techniques for making sites discoverable via search engines; native Foundry concern. |
| CLS | cumulative-layout-shift | Web Vital: measure of visual stability during page load; Foundry-relevant performance metric. |
| Configuration | config, settings | `nuxt.config.ts`, `app.config.ts`, `content.config.ts`; application and content behavior. |
| Validation Path | validation-route, check | Procedural steps for validating configuration, content schemas, or deployment readiness. |
| Documentation | docs, reference | Markdown guides and examples for using Foundry in a Nuxt 4 project. |
| MCP | tool-integration, model-context-protocol | Tools exposing Foundry capabilities to Claude for AI-assisted site building. |
| Verdaccio | local registry, publish:local | Local private npm registry used to publish `@incubrain/foundry` prerelease builds so external consumer repos (astronera, incubrain) can test layer changes without a real npm release. |
| Site Event | signal row, signal event, event row | One first-party row Foundry records about its own site (email capture, presale, booking, error, page view, scroll depth) into the durable buffer Polaris pulls. Code type is still `SignalRow`. Not a Polaris *signal* — that term is Polaris's closed four-state set. |
| Probe | uptime check, ping, health check | An outside check Polaris makes against a site's **public** URL: uptime, site-identity assertion (`/api/_health` `siteId` must match the registry), domain expiry (RDAP), SSL expiry. A site can never record its own Probes — a parked or expired domain never reaches Foundry. |
| Post | blog post, article | One post in a site's **content source** (`foundry.content.source`: the Payload CMS by default, or a fixture file). Written by the `foundry-blog` bin (CLI + MCP) through the source's writer; `upsert` always saves a draft. Its `source` field names the producer record (`polaris:article/<id>`). |
| publishAt | publish time, go-live time | A Post's ISO 8601 UTC time (`Z`, written by the CLI). The Post is shown only once `publishAt <= now`; "now" is the request time, decided in JS (`isLive`), never at build and never in SQL. |
| scheduled / live | draft, go-live | A Post's state: `draft` (`draft: true`, or `publishAt` missing/invalid — draft always wins), `scheduled` (not a draft, `publishAt` in the future — unlisted and 404), `live` (`publishAt <= now` — listed everywhere). Scheduling is visibility, not secrecy. |
| Business facts | site facts, business block | The `business` block of `config/site.yml` — name, contact, address, geo, hours, offers, events, booking — described once and rendered into the schema graph, `BookingLink` and the launch check. |
| Site kind | kind, archetype | `kind:` in `config/site.yml` (`local-lodging`, `local-service`, `software`, `publisher`, `products`); picks the schema type set emitted beside the core graph. |
| Core graph | schema graph, @graph | The one JSON-LD `@graph` every Foundry page emits: WebSite, WebPage, BreadcrumbList, the identity node with `sameAs`, ImageObject, linked by `@id`. |
| Referral class | referral.class, AI referral | Where a visit came from, on `page_request` rows: `ai-assistant`, `search`, `social` or `other`, with a short `source`. |
| Booking click | booking_click, handoff | Site Event for a click on a wa.me, tel: or `data-booking` link, carrying the landing `source`; the "Booking handoffs" KPI. |
| Launch check | foundry-launch-check | CLI that verifies the playbook's Foundry-owned launch checklist against a site URL and exits non-zero on any fail. |
| Site review | review mode, polaris review | Dev-only mode where the operator opens a site with a Polaris `rv_…` token, clicks elements to comment, and presses **End review** to send every thread to one Polaris agent run. Foundry's side is `layer/modules/review`; it captures no visitor signal and is absent from builds. |
| Pin | review pin | The numbered marker a site-review thread leaves on its element. States: `queued` → `fixed` (an agent says done) → `verified` (operator pressed "Looks right"), or `moved` when its anchor no longer matches the page. |
