<script setup lang="ts">
defineProps<{ title?: string, id?: string }>()
</script>

<template>
  <section
    :id="id"
    data-fixture-section
  >
    <h2>FIXTURE-SECTION {{ title }}</h2>
    <slot />
    <footer data-fixture-bottom>
      <slot name="bottom" />
    </footer>
  </section>
</template>
