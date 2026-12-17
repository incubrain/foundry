<script setup lang="ts">
// "It's for websites": what Foundry is not for.
defineProps<{ title: string, lead: string }>()
</script>

<template>
  <section
    id="websites"
    data-section="websites"
    class="wrap only sec"
  >
    <h2>{{ title }}</h2>
    <p class="lead">
      {{ lead }}
    </p>
  </section>
</template>

<style scoped>
.only { display: grid; grid-template-columns: minmax(0, 1fr) 600px; gap: 64px; align-items: center; padding-top: 54px; padding-bottom: 60px }
.lead { font-size: 24px; line-height: 1.38; letter-spacing: -.015em }

@media (max-width: 1179px) {
  .only { grid-template-columns: 1fr; gap: 16px }
}
@media (max-width: 699px) {
  .only { gap: 8px; padding-top: 34px; padding-bottom: 30px }
  .lead { font-size: 17px }
}
</style>
