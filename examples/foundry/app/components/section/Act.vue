<script setup lang="ts">
interface Part {
  id: string
  kind: string
  say: string
  press: string
  price?: string
  note?: string
  field?: string
  outline?: boolean
  record: { name: string, visitor: string, lines: string[] }
}

// "When they arrive, they can act": four parts drawn in the reader's colour. Pressing one
// lights the row Foundry would record for it. They are pictures of parts, so a press goes
// nowhere and sends nothing.
const props = defineProps<{ title: string, lead: string, parts: Part[], note: string, said: string }>()

const sketch = useSketch()
const lit = ref(props.parts[0]?.id)
const presses = ref(0)
const heard = ref('')

function press(part: Part) {
  lit.value = part.id
  presses.value++
  heard.value = props.said.replace('{name}', part.record.name)
}
</script>

<template>
  <section
    id="act"
    data-section="act"
    class="wrap act sec"
  >
    <div class="act-h">
      <h2>{{ title }}</h2>
      <p class="lead">
        {{ lead }}
      </p>
    </div>
    <div
      class="acts"
      :style="sketch.vars"
    >
      <div
        v-for="part in parts"
        :key="part.id"
        class="ac"
        :class="part.id === lit && ['lit', `f${presses % 2}`]"
      >
        <div class="ac-p">
          <p class="ac-k">
            {{ part.kind }}
          </p>
          <div
            class="ac-ui"
            :class="{ 'ac-pc': part.price }"
          >
            <p class="ac-s">
              {{ part.say }}
            </p>
            <p
              v-if="part.price"
              class="ac-pr"
            >
              {{ part.price }}
            </p>
            <p
              v-if="part.field"
              class="ac-f"
            >
              <span>{{ part.field }}</span><button
                type="button"
                class="ab"
                :data-signal-target="`act-${part.id}`"
                @click="press(part)"
              >
                {{ part.press }}
              </button>
            </p>
            <button
              v-else
              type="button"
              class="ab"
              :class="{ o: part.outline }"
              :data-signal-target="`act-${part.id}`"
              @click="press(part)"
            >
              {{ part.press }}
            </button>
            <p
              v-if="part.note"
              class="ac-n"
            >
              {{ part.note }}
            </p>
          </div>
        </div>
        <pre class="row"><code><span>{ name: <b>'{{ part.record.name }}'</b>,</span><span>  visitor: { class: <em>'{{ part.record.visitor }}'</em> },</span><span
          v-for="line in part.record.lines"
          :key="line"
        >{{ line }}</span></code></pre>
      </div>
    </div>
    <p class="cap act-n">
      {{ note }}
    </p>
    <p
      class="vh"
      role="status"
    >
      {{ heard }}
    </p>
  </section>
</template>

<style scoped>
.act { padding-top: 84px }
.act-h { display: grid; grid-template-columns: minmax(0, 1fr) 560px; gap: 48px; align-items: end }
.acts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; margin-top: 32px }
.ac { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); overflow: hidden; border-radius: 20px; box-shadow: inset 0 0 0 1.5px var(--line) }
.ac-p { display: flex; flex-direction: column; gap: 12px; padding: 18px 22px 22px }
.ac-k { font-size: 15px; font-weight: 600; color: var(--q) }
.ac-ui { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; gap: 12px }
.ac-s { font-size: 17px; font-weight: 500; line-height: 1.35 }
.ab { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 20px; border-radius: 8px; background: var(--fill); color: var(--onfill); font-size: 16px; font-weight: 600; white-space: nowrap; transition: transform .15s var(--ease) }
.ab:active { transform: scale(.97) }
.ab.o { background: #fff; color: var(--deep); box-shadow: inset 0 0 0 1.5px var(--deep) }
.ac-pc { gap: 4px }
.ac-pr { margin-bottom: 8px; font-size: 26px; font-weight: 600; line-height: 1.2; letter-spacing: -.025em }
.ac-n { margin-top: 6px; font-size: 14px; color: var(--q) }
.ac-f { display: flex; width: 100%; padding: 4px; border-radius: 10px; box-shadow: inset 0 0 0 1.5px var(--line) }
.ac-f > span { flex: 1; display: flex; align-items: center; padding: 0 12px; font-size: 16px; color: #59635D }
.ac-f .ab { min-height: 42px; border-radius: 7px }
.row { display: flex; align-items: center; padding: 18px 20px; background: var(--ink); color: #AEB8B1; font-size: 13px; line-height: 1.7; white-space: pre }
.row span { display: block }
.row b { font-weight: 500; color: #fff }
.row em { font-style: normal; color: var(--g) }
.lit .row { background: #16231A }
.lit .row b { border-radius: 1px; background: var(--g); color: var(--ink); box-shadow: 0 0 0 2px var(--g) }
.lit.f0 .row { animation: fl0 .9s var(--ease) }
.lit.f1 .row { animation: fl1 .9s var(--ease) }
@keyframes fl0 { from { background: #2E5A36 } }
@keyframes fl1 { from { background: #2E5A36 } }
.act-n { margin-top: 14px }

@media (max-width: 1379px) and (min-width: 1180px) {
  .acts { grid-template-columns: 1fr }
}
@media (max-width: 1179px) {
  .act-h { grid-template-columns: 1fr; gap: 26px }
  .act-h .lead { max-width: 640px }
  .acts { grid-template-columns: 1fr }
}
@media (max-width: 699px) {
  .act { padding-top: 40px }
  .act-h { gap: 12px }
  .acts { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; margin-top: 18px }
  .ac { display: contents }
  .ac-p { gap: 8px; padding: 12px 12px 14px; border-radius: 14px; box-shadow: inset 0 0 0 1.5px var(--line) }
  .ac-k { font-size: 13.5px }
  .ac-s { display: none }
  .ac-pc .ac-s { display: block; font-size: 14px }
  .ac-ui { gap: 8px; align-items: stretch }
  .ab { min-height: 44px; padding: 0 10px; font-size: 15px }
  .ac-pr { margin-bottom: 4px; font-size: 21px }
  .ac-n { display: none }
  .ac-f { flex-direction: column; gap: 4px; padding: 0; box-shadow: none }
  .ac-f .ab { min-height: 44px }
  .ac-f > span { min-height: 40px; padding: 0 10px; border-radius: 8px; font-size: 14px; box-shadow: inset 0 0 0 1.5px var(--line) }
  .ac.lit .ac-p { box-shadow: inset 0 0 0 2px var(--ink) }
  .row { display: none; grid-column: 1 / -1; order: 9; margin-top: 4px; padding: 14px 16px; border-radius: 14px; font-size: 12px }
  .ac.lit .row { display: flex }
  .act-n { display: none }
}
</style>
