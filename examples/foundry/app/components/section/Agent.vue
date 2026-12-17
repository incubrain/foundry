<script setup lang="ts">
interface Entry { name: string, who: string, where: string, tone?: 'g' | 'w' | 'e' }
interface Stream { label: string, entries: Entry[], address: string, key: string }
interface Yours { label: string, notes: { title: string, text: string, fix?: boolean }[], caption: string }

// "Your own AI agent can look after it": the record, the one export address, and what
// an agent of yours makes of it.
defineProps<{ title: string, lead: string, stream: Stream, yours: Yours, notes: string[] }>()
</script>

<template>
  <section
    id="agent"
    data-section="agent"
    class="wrap agent sec"
  >
    <div class="ag-h">
      <h2>{{ title }}</h2>
      <p class="lead">
        {{ lead }}
      </p>
    </div>
    <div class="ag">
      <div class="stream">
        <p class="ag-k">
          {{ stream.label }}
        </p>
        <ol>
          <li
            v-for="(entry, i) in stream.entries"
            :key="i"
            :class="entry.tone"
          >
            <code>{{ entry.name }}</code><span class="who">{{ entry.who }}</span><span class="wh">{{ entry.where }}</span>
          </li>
        </ol>
      </div>
      <div class="pipe">
        <svg
          viewBox="0 0 48 20"
          aria-hidden="true"
        ><path d="M0 10H44M37 3l7 7-7 7" /></svg><code>{{ stream.address }}</code><span>{{ stream.key }}</span>
      </div>
      <div class="you">
        <p class="ag-k">
          {{ yours.label }}
        </p>
        <div
          v-for="note in yours.notes"
          :key="note.title"
          class="yo"
          :class="{ fx: note.fix }"
        >
          <b>{{ note.title }}</b>
          <p>{{ note.text }}</p>
        </div>
        <p class="cap">
          {{ yours.caption }}
        </p>
      </div>
    </div>
    <div class="ag-f">
      <p
        v-for="text in notes"
        :key="text"
      >
        {{ text }}
      </p>
    </div>
  </section>
</template>

<style scoped>
.agent { padding-top: 84px }
.ag-h { display: grid; grid-template-columns: minmax(0, 1fr) 560px; gap: 48px; align-items: end }
.ag { display: grid; grid-template-columns: minmax(0, 1fr) 200px minmax(0, .9fr); align-items: center; margin-top: 32px }
.ag-k { padding-bottom: 10px; font-family: var(--mono); font-stretch: 80%; font-size: 14px; font-weight: 600 }
.stream { padding: 22px 24px 12px; border-radius: 20px; background: var(--ink); color: #fff }
.stream li { display: grid; grid-template-columns: 148px 62px minmax(0, 1fr); gap: 12px; align-items: baseline; padding: 11px 0; border-top: 1px solid #2F3833; font-size: 15px; line-height: 1.35; color: #C3CCC6 }
.stream code { font-size: 14px; color: #fff }
.who { font-family: var(--mono); font-stretch: 80%; font-size: 13px; color: #AEB8B1 }
.stream li:first-child .who { color: var(--g) }
.stream .g code { color: var(--g) }
.stream .w code { color: #F6C05A }
.stream .e code { color: #FF8A7A }
.pipe { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 0 18px; text-align: center }
.pipe svg { width: 100%; height: 20px; fill: none; stroke: var(--ink); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round }
.pipe code { font-size: 13px; overflow-wrap: anywhere }
.pipe span { font-size: 14px; color: var(--q) }
.you { padding: 22px 24px 18px; border-radius: 20px; background: var(--quiet) }
.yo { padding: 12px 0 13px; border-top: 1.5px solid var(--ink) }
.yo b { display: block; font-size: 18px; letter-spacing: -.015em }
.yo p { margin-top: 2px; font-size: 16px; line-height: 1.4; color: #2B342F }
.fx b { width: fit-content; border-radius: 2px; background: var(--g); box-shadow: 0 0 0 3px var(--g) }
.you .cap { padding-top: 12px; border-top: 1.5px solid var(--ink) }
.ag-f { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 48px; margin-top: 28px }
.ag-f p { font-size: 18px; line-height: 1.5; color: #2B342F }

@media (max-width: 1179px) {
  .ag-h { grid-template-columns: 1fr; gap: 26px }
  .ag-h .lead { max-width: 640px }
  .ag { grid-template-columns: 1fr; gap: 12px }
  .pipe { flex-direction: row; justify-content: center; padding: 4px 0 }
  .pipe svg { width: 20px; height: 44px; transform: rotate(90deg) }
  .ag-f { grid-template-columns: 1fr; gap: 16px }
}
@media (max-width: 699px) {
  .agent { padding-top: 40px }
  .ag-h { gap: 12px }
  .ag { margin-top: 18px }
  .ag-k { padding-bottom: 6px; font-size: 13px }
  .stream { margin: 0 -8px; padding: 16px 16px 6px; border-radius: 18px }
  .stream li { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 10px; padding: 7px 0 }
  .stream code { font-size: 13px }
  .wh { display: none }
  .who { font-size: 12px }
  .pipe { gap: 10px; padding: 2px 0 }
  .pipe code { font-size: 12px }
  .pipe span { font-size: 13px }
  .you { margin: 0 -8px; padding: 16px 16px 12px; border-radius: 18px }
  .yo { padding: 9px 0 10px }
  .yo b { font-size: 16px }
  .yo p { font-size: 15px; line-height: 1.35 }
  .you .cap { padding-top: 10px; font-size: 13px }
  .ag-f { display: none }
}
</style>
