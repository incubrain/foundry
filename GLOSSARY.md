# Glossary: incubrain/foundry

Everyday words that mean something special here: one line each, 30 at most. Names, and how they are heard, are in `_knowledge/speech.tsv`.

| Term | Meaning |
|------|---------|
| Validation Path | Procedural steps for validating configuration, content schemas, or deployment readiness. |
| Site Event | One first-party row Foundry records about its own site into the durable buffer Polaris pulls. |
| Probe | An outside check Polaris makes against a site's public URL: uptime, site-identity assertion, domain expiry, SSL expiry. |
| Post | One post in a site's content source (`foundry.content.source`: the Payload CMS by default, or a fixture file). |
| Business facts | The `business` block of `config/site.yml` — name, contact, address, geo, hours, offers, events, booking. |
| Site kind | `kind:` in `config/site.yml` (`local-lodging`, `local-service`, `software`, `publisher`, `products`). |
| Core graph | The one JSON-LD `@graph` every Foundry page emits: WebSite, WebPage, BreadcrumbList, the identity node with `sameAs`, ImageObject, linked by `@id`. |
| Referral class | Where a visit came from, on `page_request` rows: `ai-assistant`, `search`, `social` or `other`, with a short `source`. |
| Booking click | Site Event for a click on a wa.me, tel: or `data-booking` link, carrying the landing `source`. |
| Launch check | CLI that verifies the playbook's Foundry-owned launch checklist against a site URL and exits non-zero on any fail. |
| Site review | Dev-only mode where the operator opens a site with a Polaris `rv_…` token, clicks elements to comment. |
| Pin | The numbered marker a site-review thread leaves on its element. |
