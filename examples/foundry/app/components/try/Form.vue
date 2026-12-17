<script setup lang="ts">
export interface TryFormWords {
  name: string
  line: string
  kind: string
  colour: string
  any: string
  anyLabel: string
  colours: { name: string, hex: string }[]
}

// The try-it's fields: a name, a line, what it's for and a colour. They write
// straight into the shared sketch, so every picture follows as the reader types.
const props = defineProps<{ words: TryFormWords }>()
const emit = defineEmits<{ focus: [field: 'name' | 'line'], blur: [] }>()

const sketch = useSketch()
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
const anyOn = computed(() => !props.words.colours.some(c => same(c.hex, sketch.hex)))
const done = (e: KeyboardEvent) => (e.target as HTMLInputElement).blur()
const pick = (e: Event) => (sketch.input.hex = (e.target as HTMLInputElement).value)
</script>

<template>
  <div class="t-form">
    <div class="f f-n">
      <label for="t-name">{{ words.name }}</label>
      <input
        id="t-name"
        v-model="sketch.input.name"
        type="text"
        maxlength="48"
        autocomplete="off"
        spellcheck="false"
        enterkeyhint="done"
        :placeholder="sketch.example?.name"
        @focus="emit('focus', 'name')"
        @blur="emit('blur')"
        @keydown.enter="done"
      >
    </div>
    <div class="f f-l">
      <label for="t-line">{{ words.line }}</label>
      <input
        id="t-line"
        v-model="sketch.input.line"
        type="text"
        maxlength="110"
        autocomplete="off"
        enterkeyhint="done"
        :placeholder="sketch.example?.line"
        @focus="emit('focus', 'line')"
        @blur="emit('blur')"
        @keydown.enter="done"
      >
    </div>
    <div
      class="f f-k"
      role="group"
      aria-labelledby="t-kind"
    >
      <span
        id="t-kind"
        class="lab"
      >{{ words.kind }}</span>
      <div class="seg">
        <button
          v-for="kind in sketch.kinds"
          :key="kind.id"
          type="button"
          :aria-pressed="kind.id === sketch.input.kind"
          :data-signal-target="`try-kind-${kind.id}`"
          @click="sketch.input.kind = kind.id"
        >
          <span class="lg">{{ kind.long }}</span><span class="sh">{{ kind.short }}</span>
        </button>
      </div>
    </div>
    <div
      class="f f-c"
      role="group"
      aria-labelledby="t-col"
    >
      <span
        id="t-col"
        class="lab"
      >{{ words.colour }}</span>
      <div class="sws">
        <button
          v-for="colour in words.colours"
          :key="colour.hex"
          type="button"
          class="sw"
          :aria-label="colour.name"
          :aria-pressed="same(colour.hex, sketch.hex)"
          :data-signal-target="`try-colour-${colour.name.toLowerCase()}`"
          @click="sketch.input.hex = colour.hex"
        >
          <i :style="{ background: colour.hex }" />
        </button>
        <label
          class="any"
          :class="{ on: anyOn }"
        ><input
          type="color"
          :aria-label="words.anyLabel"
          :value="sketch.hex.toLowerCase()"
          @input="pick"
        ><span>{{ words.any }}</span></label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.t-form { grid-area: form; display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.25fr) auto auto; gap: 18px; align-items: end }
.f { display: flex; flex-direction: column; gap: 7px; min-width: 0 }
.f label:not(.any), .lab { font-size: 15px; font-weight: 500; line-height: 1.2; color: #fff }
input[type=text] { width: 100%; height: 52px; padding: 0 16px; border-radius: 10px; background: #fff; color: var(--ink); font-size: 18px; font-weight: 500; letter-spacing: -.01em }
input::placeholder { color: #59635D; opacity: 1 }
.seg { display: flex; gap: 4px; height: 52px; padding: 4px; border-radius: 10px; background: #262D29 }
.seg button { flex: 1; padding: 0 14px; border-radius: 7px; color: #fff; font-size: 17px; font-weight: 600; letter-spacing: -.015em; white-space: nowrap }
.seg button:hover { background: #3A443E }
.seg button[aria-pressed="true"] { background: var(--g); color: var(--ink) }
.sh { display: none }
.sws { display: flex; gap: 2px; align-items: center; height: 52px }
.sw { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50% }
.sw i { width: 32px; height: 32px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .28); transition: box-shadow .15s }
.sw:hover i { box-shadow: 0 0 0 2px var(--ink), 0 0 0 4px #7C8780 }
.sw[aria-pressed="true"] i { box-shadow: 0 0 0 3px var(--ink), 0 0 0 6px var(--g) }
.any { position: relative; display: inline-flex; align-items: center; justify-content: center; min-width: 52px; height: 36px; margin-left: 6px; padding: 0 12px; border-radius: 18px; font-size: 15px; font-weight: 600; color: #fff; box-shadow: inset 0 0 0 1.5px #7C8780; cursor: pointer }
.any input { position: absolute; inset: -4px 0; width: 100%; height: calc(100% + 8px); opacity: 0; cursor: pointer }
.any:hover { background: #262D29 }
.any.on { background: var(--g); color: var(--ink); box-shadow: none }
.any:focus-within { outline: 3px solid var(--g); outline-offset: 3px }

@media (max-width: 1439px) and (min-width: 1180px) {
  .seg button { padding: 0 10px }
}
@media (max-width: 1179px) {
  .t-form { display: flex; flex-wrap: wrap }
  .f-n { flex: 1 1 200px }
  .f-l { flex: 2 1 320px }
  .f-k { flex: 1 1 380px }
  .f-c { flex: 0 0 auto }
}
@media (max-width: 699px) {
  .t-form { flex-direction: column; flex-wrap: nowrap; align-items: stretch; gap: 12px; margin-top: 12px }
  .t-form > .f { flex: none }
  .f { gap: 6px }
  input[type=text] { height: 48px }
  .f label:not(.any), .lab { font-size: 14px }
  .seg { height: 50px; padding: 3px; gap: 2px }
  .seg button { padding: 0 4px; font-size: 16px }
  .lg { display: none }
  .sh { display: inline }
  .sws { height: 46px; gap: 4px }
  .any { margin-left: auto; padding: 0 18px }
}
</style>
