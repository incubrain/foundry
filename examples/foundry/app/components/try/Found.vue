<script setup lang="ts">
export interface TryFoundWords {
  search: string
  link: string
  ai: string
}

// What the reader's page gives search engines, a shared link and AI assistants.
// The name and the line are marked, so they light up while their field is in use.
defineProps<{ words: TryFoundWords, linkAlt: string }>()

const sketch = useSketch()
const fitName = computed(() => (sketch.input.kind === 'brand' ? '84,16,74' : '24,14,32'))
const fitLine = computed(() => (sketch.input.kind === 'brand' ? '25,14,0' : '42,15,0'))
</script>

<template>
  <div class="t-found">
    <div class="fc fc-s">
      <h3>{{ words.search }}</h3>
      <p class="ls-u">
        <span class="mk n">{{ sketch.host }}</span>
      </p>
      <p class="ls-t">
        <span class="mk n">{{ sketch.name }}</span>: <span class="mk l">{{ sketch.lineShort }}</span>
      </p>
      <p class="ls-d">
        <span class="mk l">{{ sketch.lineStop }}</span> {{ sketch.tail }}
      </p>
    </div>
    <div class="fc fc-l">
      <h3>{{ words.link }}</h3>
      <div
        class="og"
        :class="`is-${sketch.input.kind}`"
        :style="sketch.vars"
        role="img"
        :aria-label="linkAlt"
      >
        <b :data-fit="fitName">{{ sketch.name }}</b>
        <p :data-fit="fitLine">
          {{ sketch.line }}
        </p>
        <i />
      </div>
      <p class="og-h">
        <span class="mk n">{{ sketch.host }}</span>
      </p>
    </div>
    <div class="fc fc-a">
      <h3>{{ words.ai }}</h3>
      <p class="tx">
        <span># <span class="mk n">{{ sketch.name }}</span></span>
        <span>&gt; <span class="mk l">{{ sketch.lineStop }}</span></span>
        <span
          v-for="page in sketch.pages"
          :key="page.path"
          class="tx-l"
        >- [{{ page.title }}](<span class="mk n">{{ sketch.host }}</span>/{{ page.path }})</span>
      </p>
    </div>
  </div>
</template>

<style scoped>
.t-found { grid-area: found; display: flex; flex-direction: column; gap: 12px; min-width: 0; height: 626px }
.fc { min-width: 0; padding: 16px 18px; border-radius: 14px; background: #fff; color: var(--ink) }
h3 { margin-bottom: 10px; font-size: 15px; font-weight: 600; line-height: 1.2; letter-spacing: -.005em; color: var(--q) }
.fc-l { flex: 1; display: flex; flex-direction: column; min-height: 0 }
.ls-u { overflow: hidden; font-size: 14px; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap }
.ls-t { display: -webkit-box; margin: 3px 0 5px; overflow: hidden; font-size: 20px; font-weight: 600; line-height: 1.22; letter-spacing: -.02em; overflow-wrap: anywhere; -webkit-line-clamp: 2; -webkit-box-orient: vertical }
.ls-d { display: -webkit-box; overflow: hidden; font-size: 15px; line-height: 1.4; color: #39423D; overflow-wrap: anywhere; -webkit-line-clamp: 2; -webkit-box-orient: vertical }
.og { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: space-between; min-height: 0; padding: 20px 22px 30px; overflow: hidden; border-radius: 8px 8px 0 0; background: var(--c); color: var(--on); font-family: var(--k1); box-shadow: inset 0 0 0 1px var(--rule) }
.og, .og * { transition: background-color .25s, color .25s, border-color .25s }
.og b { font-size: 25px; font-weight: 400; line-height: 1.1; letter-spacing: -.02em }
.og p { font-size: 34px; line-height: 1.06; letter-spacing: -.025em; text-wrap: balance }
.og i { position: absolute; left: 0; right: 0; bottom: 0; height: 12px; background: var(--shade) }
.og.is-brand { font-family: var(--k2) }
.og.is-brand b { font-size: 60px; font-weight: 900; font-stretch: 125%; line-height: .95; letter-spacing: -.05em }
.og.is-brand p { font-size: 25px; font-weight: 700 }
.og.is-product { font-family: var(--k3) }
.og.is-product b, .og.is-product p { font-weight: 800; letter-spacing: -.04em }
.og.is-service { font-family: var(--k4) }
.og.is-service b, .og.is-service p { font-weight: 800; letter-spacing: -.035em }
.og-h { overflow: hidden; padding: 9px 12px; border-radius: 0 0 8px 8px; background: var(--quiet); font-size: 14px; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap }
.tx, .ls-t, .ls-d { text-wrap: wrap }
.tx { font-family: var(--mono); font-stretch: 80%; letter-spacing: -.01em; font-size: 12.5px; line-height: 1.6; overflow-wrap: anywhere }
.tx > span { display: -webkit-box; overflow: hidden; -webkit-line-clamp: 2; -webkit-box-orient: vertical }
.tx > .tx-l { display: block; text-overflow: ellipsis; white-space: nowrap }
.mk { border-radius: 2px; transition: background-color .15s, box-shadow .15s; -webkit-box-decoration-break: clone; box-decoration-break: clone }
.ls-u, .ls-t, .ls-d, .tx > span { margin-left: -4px; padding-left: 4px }
.f-name .mk.n, .f-line .mk.l { background: var(--g); box-shadow: 0 0 0 3px var(--g) }

@media (max-width: 1179px) {
  .t-found { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: auto 1fr; height: 348px }
  .fc-l { grid-column: 2; grid-row: 1 / 3 }
}
@media (max-width: 699px) {
  .t-found { display: block; height: auto }
  .fc { display: none; height: 354px; padding: 16px 18px; border-radius: 14px }
  .v-search .fc-s, .v-link .fc-l, .v-ai .fc-a { display: flex; flex-direction: column }
  h3 { margin-bottom: auto }
  .fc-s::after, .fc-a::after { content: ''; margin-top: auto }
  .fc-s .ls-u { margin-top: 16px; font-size: 16px }
  .fc-s .ls-t { margin: 6px 0 10px -4px; font-size: 27px; line-height: 1.16; -webkit-line-clamp: 4 }
  .fc-s .ls-d { font-size: 17px; line-height: 1.45; -webkit-line-clamp: 4 }
  .fc-l h3 { margin-bottom: 14px }
  .og { padding: 18px 20px 30px }
  .fc-a .tx { margin-top: 16px; font-size: 15px; line-height: 1.75 }
  .fc-a .tx > span { -webkit-line-clamp: 4 }
  .typing .fc { height: 200px; padding: 12px 14px }
  .typing h3 { display: none }
  .typing .fc-s .ls-t { font-size: 19px; -webkit-line-clamp: 2 }
  .typing .fc-s .ls-d { font-size: 15px; -webkit-line-clamp: 2 }
  .typing .og { padding: 12px 14px 20px }
}
</style>
