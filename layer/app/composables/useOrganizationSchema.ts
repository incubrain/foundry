import {
  eventInputs,
  isLocalKind,
  localBusinessInput,
  organizationInput,
  productInputs,
  softwareAppInput,
} from '../../shared/business-facts'
import type { BusinessFacts, SiteKind } from '../../shared/business-facts'

/**
 * Emits the site's core schema.org graph (product-validator-j9u.5) from
 * `config/site.yml`: WebSite + WebPage on every page, the business identity
 * (Organization, or LocalBusiness for the `local-*` kinds) with sameAs, and
 * the type set the site `kind` picks — Event, SoftwareApplication or Product.
 * BreadcrumbList is added beside this call in app.vue (`useBreadcrumbItems`),
 * Article/Person per post by `useArticleSchema`. All nodes resolve to stable
 * @nuxtjs/seo `@id`s (`#website`, `#webpage`, `#identity`), so they merge into
 * one `@graph` rather than duplicating.
 *
 * Every field is optional here even though the content schema requires `name`,
 * because this also runs for consumers who haven't populated `config/site.yml`
 * yet (fresh layer install) — degrade by omitting the key, never emit an empty
 * string into the graph.
 */
export function useOrganizationSchema(
  business: BusinessFacts | undefined,
  socials: Record<string, string> | undefined,
  kind?: SiteKind,
) {
  // WebSite/WebPage always: this is the layer's only site-wide `useSchemaOrg`
  // call, so an early return left an empty `data-nuxt-schema-org` payload
  // possible (product-validator-918).
  const core = [defineWebSite({}), defineWebPage({})]
  if (!business?.name) {
    useSchemaOrg(core)
    return
  }

  // define* helpers are typed to the vocabulary nuxt-schema-org knows; the
  // facts carry valid schema.org keys it does not model (checkinTime,
  // amenityFeature, potentialAction), so the inputs are passed loosely.
  type Loose = Record<string, never>
  const identity = isLocalKind(kind)
    ? defineLocalBusiness(localBusinessInput(business, socials, kind!) as Loose)
    : defineOrganization(organizationInput(business, socials) as Loose)

  const typeSet = kind === 'software'
    ? [defineSoftwareApp(softwareAppInput(business) as Loose)]
    : kind === 'products'
      ? productInputs(business).map(input => defineProduct(input as Loose))
      : isLocalKind(kind)
        ? eventInputs(business).map(input => defineEvent(input as Loose))
        : []

  useSchemaOrg([...core, identity, ...typeSet])
}
