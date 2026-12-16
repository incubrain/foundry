// Plain data, so the module (build time) and the block converter (Nitro) share one table.

/** CMS page blocks v1.1 section 5: blockType -> component (`siteComponent` and unknown types are resolved apart). */
export const BLOCK_COMPONENTS: Record<string, string> = {
  pageHero: 'PageHeroWrapper',
  section: 'SectionWrapper',
  pageCard: 'UPageCard',
  pageGrid: 'UPageGrid',
  carousel: 'Carousel',
  timelineStrip: 'TimelineStrip',
  impactStats: 'ImpactStats',
  logoBar: 'LogoBar',
  button: 'UButton',
  cta: 'UPageCTA',
  founderQuote: 'FounderQuote',
  separator: 'USeparator',
  image: 'ProseImg',
  videoEmbed: 'VideoIframe',
  container: 'div',
}
