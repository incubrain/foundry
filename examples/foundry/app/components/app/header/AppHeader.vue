<script setup lang="ts">
// The site's own header, on every page: the mark, Docs, GitHub and Start.
// Light only, so no colour-mode switch; no search. Words: content/config/navigation.yml.
const { header } = await useSiteNavigation()
</script>

<template>
  <header
    id="top"
    class="wrap nav"
  >
    <NuxtLink
      class="mark"
      to="/#top"
      :aria-label="header?.top"
    >
      <UIcon
        name="i-custom:foundry"
        class="mark-i"
        aria-hidden="true"
      />{{ header?.title }}
    </NuxtLink>
    <nav
      class="navl"
      :aria-label="header?.label"
    >
      <a
        v-for="link in header?.navigation"
        :key="link.to"
        :href="link.to"
      >{{ link.label }}</a>
    </nav>
    <NuxtLink
      v-if="header?.action"
      class="btn"
      :to="header.action.to"
      data-signal-target="start-header"
    >
      {{ header.action.label }}
    </NuxtLink>
  </header>
</template>

<style scoped>
.nav { display: flex; align-items: center; gap: 36px; height: 76px }
.navl { display: flex; gap: 28px; margin-left: auto; font-size: 17px; font-weight: 500 }
.navl a { display: inline-flex; align-items: center; min-height: 44px; text-decoration: none }
.navl a:hover { text-decoration: underline; text-underline-offset: 5px }
.btn { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 22px; border-radius: 9px; background: var(--ink); color: #fff; font-weight: 600; font-size: 17px; text-decoration: none }
.btn:hover { background: #2A332E }

@media (max-width: 699px) {
  .nav { height: 64px; gap: 18px }
  /* links padded out to 44px wide; the gap and margin take it back, so nothing moves */
  .navl { gap: 8px; margin-right: -5px; font-size: 16px }
  .navl a { padding: 0 5px }
  .btn { min-height: 44px; padding: 0 16px; font-size: 16px }
}
</style>
