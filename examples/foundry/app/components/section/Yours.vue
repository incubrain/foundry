<script setup lang="ts">
interface Row { id: 'head' | 'faq' | 'foot', label: string, file: string, own: boolean }
interface OwnSketch { note: string, alt: string, links: string[], footLinks: string[], action: string, questions: string, asks: string[] }

// "What people see is yours to change": swap Foundry's header, questions and footer for
// your own, drawn in the reader's name, line and colour.
const props = defineProps<{ title: string, lead: string, rows: Row[], labels: { theirs: string, yours: string }, sketch: OwnSketch }>()

const reader = useSketch()
const own = reactive(Object.fromEntries(props.rows.map(row => [row.id, row.own])) as Record<Row['id'], boolean>)
const look = (id: Row['id']) => (own[id] ? 'y' : 't')
</script>

<template>
  <section
    id="yours"
    data-section="yours"
    class="wrap swap sec"
  >
    <div class="sw-t">
      <h2>{{ title }}</h2>
      <p class="lead">
        {{ lead }}
      </p>
      <div class="sw-l">
        <div
          v-for="row in rows"
          :key="row.id"
          class="sr"
          :class="{ 'sr-f': row.id === 'foot' }"
        >
          <p><b>{{ row.label }}</b><code>{{ row.file }}</code></p>
          <div
            class="two"
            role="group"
            :aria-label="row.label"
          >
            <button
              type="button"
              :aria-pressed="!own[row.id]"
              :data-signal-target="`yours-${row.id}-theirs`"
              @click="own[row.id] = false"
            >
              {{ labels.theirs }}
            </button>
            <button
              type="button"
              class="mine"
              :aria-pressed="own[row.id]"
              :data-signal-target="`yours-${row.id}-yours`"
              @click="own[row.id] = true"
            >
              {{ labels.yours }}
            </button>
          </div>
        </div>
      </div>
    </div>
    <BrowserFrame
      class="sw-w"
      :host="reader.host"
      :note="sketch.note"
    >
      <div
        class="ow"
        :class="reader.kindClass"
        :style="reader.vars"
        role="img"
        :aria-label="sketch.alt.replace('{name}', reader.name)"
      >
        <div
          :key="`head-${own.head}`"
          class="op"
          :class="look('head')"
        >
          <div class="o-head">
            <strong>{{ reader.name }}</strong><span class="o-n"><span
              v-for="link in sketch.links"
              :key="link"
            >{{ link }}</span></span><span class="o-b">{{ sketch.action }}</span>
          </div>
        </div>
        <div
          :key="`faq-${own.faq}`"
          class="op"
          :class="look('faq')"
        >
          <div class="o-faq">
            <p class="o-h">
              {{ sketch.questions }}
            </p>
            <div class="o-q">
              <template
                v-for="(ask, i) in sketch.asks"
                :key="ask"
              >
                <p><b>{{ ask }}</b><i /></p>
                <p
                  v-if="i === 0"
                  class="o-a"
                >
                  {{ reader.lineStop }}
                </p>
              </template>
            </div>
          </div>
        </div>
        <div
          :key="`foot-${own.foot}`"
          class="op op-f"
          :class="look('foot')"
        >
          <div class="o-foot">
            <strong>{{ reader.name }}</strong><span class="o-n"><span
              v-for="link in sketch.footLinks"
              :key="link"
            >{{ link }}</span></span>
          </div>
        </div>
      </div>
    </BrowserFrame>
  </section>
</template>

<style scoped>
.swap { display: grid; grid-template-columns: 472px minmax(0, 1fr); gap: 56px; align-items: start; padding-top: 84px }
h2 { font-size: 64px }
.lead { margin-top: 22px }
.sw-l { margin-top: 26px; border-bottom: 1.5px solid var(--ink) }
.sr { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 0; border-top: 1.5px solid var(--ink) }
.sr b { display: block; font-size: 20px; line-height: 1.25; letter-spacing: -.02em }
.sr code { font-size: 12px; color: var(--q) }
.two { flex: none; display: flex; padding: 3px; border-radius: 9px; background: var(--quiet); box-shadow: inset 0 0 0 1px var(--line) }
.two button { min-height: 44px; padding: 0 14px; border-radius: 6px; font-size: 16px; font-weight: 600 }
.two button:hover { background: #fff }
.two button[aria-pressed="true"] { background: var(--ink); color: #fff }
.two .mine[aria-pressed="true"] { background: var(--g); color: var(--ink) }
.sw-w { margin-top: 6px; box-shadow: var(--sh) }
.ow { font-family: var(--k3); font-size: 16px; line-height: 1.45 }
.ow strong, .o-h { min-width: 0; overflow-wrap: anywhere }
.o-head, .o-foot { display: flex; align-items: center; gap: 26px; min-height: 78px; padding: 16px 32px }
.o-n { flex: none; display: flex; gap: 22px; margin-left: auto }
.o-b { flex: none; font-weight: 600 }
.o-faq { display: grid; grid-template-columns: .8fr 1fr; gap: 32px; align-items: start; min-height: 226px; padding: 40px 32px }
.o-h { font-size: 28px; font-weight: 700; line-height: 1.1; letter-spacing: -.02em }
.o-q p { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 46px; border-top: 1px solid #DDE2DE }
.o-q .o-a { display: block; min-height: 0; padding: 0 24px 14px 0; border: 0; overflow-wrap: anywhere }
.o-q b { font-weight: 600 }
.o-q i { flex: none; width: 13px; height: 13px; background: linear-gradient(currentColor, currentColor) center / 100% 2px no-repeat, linear-gradient(currentColor, currentColor) center / 2px 100% no-repeat }
.op { animation: kin .4s var(--ease) }
@keyframes kin { from { opacity: 0; transform: translateY(14px) } }
.t .o-head, .t .o-foot { background: #fff; color: #1C211E; border-bottom: 1px solid #DDE2DE }
.t .o-b { padding: 0 16px; border-radius: 6px; background: #1C211E; color: #fff; line-height: 40px }
.t .o-faq { background: #FAFBFA; border-bottom: 1px solid #DDE2DE }
.is-founder .y { font-family: var(--k1) }
.is-brand .y { font-family: var(--k2) }
.is-service .y { font-family: var(--k4) }
.is-founder .y :is(strong, .o-h, b) { font-weight: 400 }
.is-brand .y :is(strong, .o-h) { font-weight: 900; font-stretch: 125%; letter-spacing: -.045em }
.is-product .y :is(strong, .o-h), .is-service .y :is(strong, .o-h) { font-weight: 800; letter-spacing: -.035em }
.y .o-head { min-height: 92px; background: var(--c); color: var(--on) }
.y .o-head strong { font-size: 30px; line-height: 1.05 }
.y .o-b { padding: 0 20px; border-radius: 22px; background: var(--on); color: var(--c); line-height: 44px }
.y .o-faq { background: var(--tint2); color: var(--deep) }
.y .o-faq .o-h { font-size: 56px; line-height: .95 }
.y .o-q p { border-top: 2px solid var(--deep) }
.y .o-q .o-a { border: 0 }
.y .o-foot { align-items: flex-end; min-height: 176px; padding-bottom: 24px; background: var(--c); color: var(--on) }
.y .o-foot strong { font-size: 64px; line-height: .95; letter-spacing: -.045em }

@media (max-width: 1179px) {
  .swap { grid-template-columns: 1fr; gap: 36px }
  h2 { font-size: 60px }
}
@media (max-width: 699px) {
  .swap { display: flex; flex-direction: column; align-items: stretch; gap: 20px; padding-top: 44px }
  h2 { font-size: 42px; line-height: 1 }
  .lead { margin-top: 12px }
  .sw-l { margin-top: 14px }
  .sr { padding: 7px 0 }
  .sr code, .sr-f, .op-f { display: none }
  .o-head, .o-foot, .o-faq { padding: 14px 18px }
  .o-n { gap: 14px }
  .o-head { min-height: 60px }
  .o-head .o-n { display: none }
  .o-b { margin-left: auto }
  .o-faq { grid-template-columns: 1fr; gap: 10px; min-height: 0; padding-top: 20px }
  .o-h { font-size: 24px }
  .o-q p:nth-child(n+3) { display: none }
  .o-q p { min-height: 42px }
  .y .o-head { min-height: 68px }
  .y .o-head strong { font-size: 24px }
  .y .o-faq .o-h { font-size: 42px }
  .o-foot { flex-wrap: wrap; gap: 8px 20px; min-height: 60px; font-size: 15px }
  .y .o-foot { flex-direction: column; align-items: flex-start; justify-content: flex-end; min-height: 128px }
  .y .o-foot strong { font-size: 44px }
  .y .o-foot .o-n { margin-left: 0 }
}
</style>
