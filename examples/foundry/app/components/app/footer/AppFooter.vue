<script setup lang="ts">
// The site's own footer, on every page. Words: content/config/navigation.yml.
const { header, footer } = await useSiteNavigation()
</script>

<template>
  <footer class="end">
    <div class="wrap foot">
      <p class="mark">
        <UIcon
          name="i-custom:foundry"
          class="mark-i"
        />{{ header?.title }}
      </p>
      <p
        v-if="footer?.note"
        class="ft-w"
      >
        {{ footer.note }} <a
          v-if="footer.maker"
          :href="footer.maker.to"
        >{{ footer.maker.label }}</a>.
      </p>
      <nav :aria-label="footer?.label">
        <a
          v-for="link in footer?.bottom"
          :key="link.to"
          :href="link.to"
        >{{ link.label }}</a>
      </nav>
    </div>
  </footer>
</template>

<style scoped>
.end { --focus: var(--g); background: var(--ink); color: #fff }
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: 28px; padding-top: 26px; padding-bottom: 34px }
.ft-w { font-size: 16px; color: #C3CCC6 }
.ft-w a { text-decoration: underline }
nav { display: flex; gap: 26px; margin-left: auto; font-size: 16px; font-weight: 500 }
nav a { display: inline-flex; align-items: center; min-height: 44px; text-decoration: none }
nav a:hover { text-decoration: underline; text-underline-offset: 5px }

@media (max-width: 699px) {
  .foot { gap: 2px 16px; padding-top: 12px; padding-bottom: 16px }
  .ft-w { width: 100%; font-size: 15px }
  /* links padded out to 44px wide; the gap and margin take it back, so nothing moves */
  nav { flex-wrap: wrap; gap: 0 3px; margin: 8px 0 0 -6px; font-size: 15px }
  nav a { padding: 0 6px }
}
</style>
