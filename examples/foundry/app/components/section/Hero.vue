<script setup lang="ts">
import type { CopyWords } from '../CopyCommand.vue'

// The opening: the headline, what Foundry is, and the install command.
defineProps<{ title: string[], lead: string, command: string, note: string, copy: CopyWords }>()
</script>

<template>
  <section
    id="hero"
    data-section="hero"
    class="wrap hero sec"
  >
    <div class="htop">
      <h1>
        <span
          v-for="(part, i) in title"
          :key="i"
          class="br"
        >{{ part }}{{ i < title.length - 1 ? ' ' : '' }}</span>
      </h1>
      <div class="hside">
        <p class="lead">
          {{ lead }}
        </p>
        <CopyCommand
          :command="command"
          :words="copy"
          target="install-copy"
        />
        <p class="h-n">
          {{ note }}
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero { padding-top: 12px }
.htop { display: grid; grid-template-columns: minmax(0, 1fr) 452px; gap: 48px; align-items: end }
h1 { margin: 0 0 4px -5px; font-size: 104px; font-weight: 600; line-height: .92; letter-spacing: -.05em }
.br { display: block }
.hside { display: flex; flex-wrap: wrap; align-items: center; gap: 16px }
.hside .lead { font-size: 18px; line-height: 1.36 }
.h-n { max-width: 80px; font-size: 15px; line-height: 1.3; color: var(--q) }

@media (max-width: 1439px) and (min-width: 1180px) {
  h1 { font-size: calc(7.6vw - 10px) }
  .htop { grid-template-columns: minmax(0, 1fr) 420px }
  .hside .lead { font-size: 17px }
  .h-n { display: none }
}
@media (max-width: 1179px) {
  h1 { font-size: clamp(48px, 10.6vw, 104px) }
  .htop { grid-template-columns: 1fr; gap: 22px }
  .hside .lead { max-width: 680px; font-size: 20px }
  .h-n { max-width: none }
}
@media (max-width: 699px) {
  .hero { padding-top: 8px }
  h1 { margin-left: -3px; font-size: clamp(44px, 13.8vw, 56px); line-height: .94 }
  .br { display: inline }
  .htop { gap: 16px }
  .hside { flex-direction: column; align-items: stretch; gap: 16px }
  .h-n { display: none }
  .hside .lead { font-size: 17px; line-height: 1.4 }
}
</style>
