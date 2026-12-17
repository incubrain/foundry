<script setup lang="ts">
import type { CopyWords } from '../CopyCommand.vue'

// The close, on the dark foot of the page: install, then one line in nuxt.config.ts.
defineProps<{
  title: string
  lead: string
  steps: { run: string, then: string, file: string }
  command: { install: string, extend: string }
  copy: CopyWords
}>()
</script>

<template>
  <section
    id="start"
    data-section="start"
    class="end sec"
  >
    <div class="wrap start">
      <h2>{{ title }}</h2>
      <div class="st-r">
        <p class="lead">
          {{ lead }}
        </p>
        <p class="st-s">
          {{ steps.run }}
        </p>
        <CopyCommand
          :command="command.install"
          :words="copy"
          target="install-copy-start"
          big
        />
        <p class="st-s">
          {{ steps.then }} <code>{{ steps.file }}</code>
        </p>
        <p class="st-c">
          <code>{{ command.extend }}</code>
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.end { --focus: var(--g); background: var(--ink); color: #fff }
.start { display: grid; grid-template-columns: minmax(0, 1fr) 600px; gap: 64px; align-items: end; padding-top: 70px; padding-bottom: 48px }
h2 { font-size: 92px; line-height: .94; letter-spacing: -.048em }
.lead { font-size: 22px; color: #fff }
.st-s { margin-top: 24px; font-size: 17px; color: #C3CCC6 }
.st-s code { font-size: 15px; color: #fff }
.st-c { margin-top: 10px; padding: 0 24px; border-radius: 10px; font-size: 19px; line-height: 72px; box-shadow: inset 0 0 0 1.5px #4B544F }

@media (max-width: 1439px) and (min-width: 1180px) {
  h2 { font-size: 80px }
}
@media (max-width: 1179px) {
  .start { grid-template-columns: 1fr; gap: 26px }
  h2 { font-size: 76px }
  .st-c { max-width: 600px }
}
@media (max-width: 699px) {
  .start { gap: 14px; padding-top: 38px; padding-bottom: 20px }
  h2 { font-size: 47px; line-height: .95 }
  .lead { font-size: 17px }
  .st-s { margin-top: 14px; font-size: 16px }
  .st-c { padding: 0 16px; font-size: 14.5px; line-height: 56px }
}
</style>
