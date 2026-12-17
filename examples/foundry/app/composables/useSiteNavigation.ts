/**
 * The header and footer words from content/config/navigation.yml. The layer's
 * injected `navigation_header` / `navigation_footer` carry only its own fields, so
 * the site reads the file itself for the Start button, the menu labels and the
 * footer's line. One query, shared by the header and the footer.
 */
export async function useSiteNavigation() {
  const { data } = await useAsyncData('site-navigation', () => queryCollection('navigation').first())
  return {
    header: computed(() => data.value?.header),
    footer: computed(() => data.value?.footer),
  }
}
