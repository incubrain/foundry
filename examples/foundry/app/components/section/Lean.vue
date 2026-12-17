<script setup lang="ts">
interface Line { text: string, when?: string }
interface ConfFile { name: string, lines: Line[] }
interface Add { id: string, title: string, text: string, on?: boolean }
interface Config { files: ConfFile[], env: ConfFile, whole: string }

// "Start lean, and add to it": the whole setup, and switches that show the lines each
// extra adds to it.
const props = defineProps<{ title: string, lead: string, config: Config, adds: Add[] }>()

const reader = useSketch()
const on = reactive(Object.fromEntries(props.adds.map(add => [add.id, !!add.on])) as Record<string, boolean>)
const shown = (line: Line) => !line.when || on[line.when]
const some = computed(() => props.config.env.lines.some(line => line.when && on[line.when]))
const text = (line: Line) => line.text.replace('{name}', reader.name)
</script>

<template>
  <section
    id="lean"
    data-section="lean"
    class="wrap lean sec"
  >
    <div
      class="conf"
      aria-live="polite"
    >
      <div class="cf-2">
        <div
          v-for="file in config.files"
          :key="file.name"
        >
          <p class="cf-f">
            {{ file.name }}
          </p>
          <pre class="cf"><code><template
            v-for="(line, i) in file.lines"
            :key="i"
          ><span
            v-if="shown(line)"
            class="cl"
            :class="{ add: line.when }"
          >{{ text(line) }}</span></template></code></pre>
        </div>
      </div>
      <div
        v-if="some"
        class="env"
      >
        <p class="cf-f">
          {{ config.env.name }}
        </p>
        <pre class="cf"><code><template
          v-for="(line, i) in config.env.lines"
          :key="i"
        ><span
          v-if="shown(line)"
          class="cl"
          :class="{ add: line.when }"
        >{{ text(line) }}</span></template></code></pre>
      </div>
      <p
        v-else
        class="cf-all"
      >
        {{ config.whole }}
      </p>
    </div>
    <div class="lean-t">
      <h2>{{ title }}</h2>
      <p class="lead">
        {{ lead }}
      </p>
      <div class="adds">
        <button
          v-for="add in adds"
          :key="add.id"
          type="button"
          class="ad"
          role="switch"
          :aria-checked="on[add.id]"
          :data-signal-target="`lean-${add.id}`"
          @click="on[add.id] = !on[add.id]"
        >
          <span><b>{{ add.title }}</b><em>{{ add.text }}</em></span><i />
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lean { display: grid; grid-template-columns: minmax(0, 1fr) 600px; gap: 64px; align-items: start; padding-top: 84px }
h2 { font-size: 64px }
.lead { margin-top: 20px }
.conf { align-self: stretch; display: flex; flex-direction: column; padding: 32px 40px 34px; border-radius: 24px; background: var(--quiet) }
.cf-f { padding-bottom: 8px; border-bottom: 1.5px solid var(--ink); font-family: var(--mono); font-stretch: 80%; font-size: 14px; font-weight: 600 }
.cf-2 { display: grid; grid-template-columns: 1.65fr 1fr; gap: 24px }
.env { margin-top: 26px }
.cf { margin-top: 10px; font-size: 15px; line-height: 1.68; white-space: pre-wrap; overflow-wrap: anywhere }
.cl { display: block; width: fit-content; max-width: 100% }
.cl.add { border-radius: 1px; background: var(--g); box-shadow: 0 0 0 2px var(--g) }
.cf-all { margin-top: auto; padding-top: 26px; font-size: 54px; font-weight: 600; line-height: 1; letter-spacing: -.04em }
.adds { margin-top: 26px; border-bottom: 1.5px solid var(--ink) }
.ad { display: flex; align-items: center; justify-content: space-between; gap: 20px; width: 100%; min-height: 72px; padding: 10px 0; border-top: 1.5px solid var(--ink); text-align: left; font-size: 16px; line-height: 1.35; color: #2B342F }
.ad em { font-style: normal }
.ad b { display: block; font-size: 20px; letter-spacing: -.02em; color: var(--ink) }
.ad i { flex: none; position: relative; width: 60px; height: 34px; border-radius: 17px; background: #6B756F; transition: background .2s }
.ad i::after { content: ''; position: absolute; left: 4px; top: 4px; width: 26px; height: 26px; border-radius: 50%; background: #fff; transition: transform .25s var(--ease), background .2s }
.ad:hover i { background: #4B544F }
.ad[aria-checked="true"] i { background: var(--g) }
.ad[aria-checked="true"] i::after { background: var(--ink); transform: translateX(26px) }

@media (max-width: 1179px) {
  .lean { grid-template-columns: 1fr; gap: 36px }
  .lean-t { order: -1 }
  h2 { font-size: 60px }
}
@media (max-width: 699px) {
  .lean { display: flex; flex-direction: column; align-items: stretch; gap: 20px; padding-top: 44px }
  h2 { font-size: 42px; line-height: 1 }
  .lead { margin-top: 12px }
  .conf { margin: 0 -8px; padding: 20px; border-radius: 18px }
  .cf-2 { grid-template-columns: 1fr; gap: 16px }
  .env { margin-top: 16px }
  .cf-all { display: none }
  .cf { margin-top: 6px; font-size: 13px; line-height: 1.65 }
  .cf-f { padding-bottom: 6px; font-size: 13px }
  .adds { margin-top: 14px }
  .ad { min-height: 56px; padding: 6px 0; line-height: 1.2 }
  .ad em { display: none }
  .ad b { font-size: 18px }
}
</style>
