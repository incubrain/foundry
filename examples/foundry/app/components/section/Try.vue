<script setup lang="ts">
import type { SketchKind } from '../../composables/useSketch'
import type { TryFormWords } from '../try/Form.vue'
import type { TryFoundWords } from '../try/Found.vue'
import type { FounderWords } from '../sketch/Founder.vue'
import type { BrandWords } from '../sketch/Brand.vue'
import type { ProductWords } from '../sketch/Product.vue'
import type { ServiceWords } from '../sketch/Service.vue'

interface TryKind extends SketchKind {
  sketch: FounderWords & BrandWords & ProductWords & ServiceWords
}
interface TryViewWords {
  note: string
  label: string
  emptyHost: string
  tabs: { id: string, label: string }[]
  found: TryFoundWords
  alt: { sketch: string, link: string }
}

// "Try it with your own words": the reader's name, line, kind and colour, drawn as a
// home page, a search listing, a shared link and what an AI assistant reads. On a phone
// one picture shows at a time, flipped by the tabs under it.
const props = defineProps<{
  title: string
  kinds: TryKind[]
  form: TryFormWords
  view: TryViewWords
  note: { lead: string, main: string, tail: string }
}>()

const sketch = useSketch({ kinds: props.kinds, emptyHost: props.view.emptyHost })
const words = computed(() => props.kinds.find(k => k.id === sketch.input.kind)?.sketch)
const shown = ref(props.view.tabs[0]?.id)

const box = ref<HTMLElement | null>(null)
const frame = ref<HTMLElement | null>(null)
const { fit } = useFitText(box)
const { focus, top, onFocus, onBlur } = useTypingPin(box, frame)
watch(() => [sketch.name, sketch.line, sketch.input.kind, shown.value, focus.value], () => fit(), { flush: 'post' })

const said = (text: string) => text.replace('{name}', sketch.name).replace('{line}', sketch.line)
</script>

<template>
  <section
    id="try"
    data-section="try"
    class="wrap sec"
  >
    <div
      ref="box"
      class="try"
      :class="focus && ['typing', `f-${focus}`]"
    >
      <h2 class="vh">
        {{ title }}
      </h2>
      <div class="t-edit">
        <div
          ref="frame"
          class="t-view"
          :class="`v-${shown}`"
          :style="top ? { top: `${top}px` } : undefined"
        >
          <BrowserFrame
            :host="sketch.host"
            :note="view.note"
          >
            <div
              class="sk"
              :class="sketch.kindClass"
              :style="sketch.vars"
              role="img"
              :aria-label="said(view.alt.sketch)"
            >
              <template v-if="words">
                <SketchFounder
                  v-if="sketch.input.kind === 'founder'"
                  :words="words"
                />
                <SketchBrand
                  v-else-if="sketch.input.kind === 'brand'"
                  :words="words"
                />
                <SketchProduct
                  v-else-if="sketch.input.kind === 'product'"
                  :words="words"
                />
                <SketchService
                  v-else
                  :words="words"
                />
              </template>
            </div>
          </BrowserFrame>
          <TryFound
            :words="view.found"
            :link-alt="said(view.alt.link)"
          />
          <div
            class="tabs"
            role="group"
            :aria-label="view.label"
          >
            <button
              v-for="tab in view.tabs"
              :key="tab.id"
              type="button"
              :aria-pressed="shown === tab.id"
              :data-signal-target="`try-view-${tab.id}`"
              @click="shown = tab.id"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>
        <TryForm
          :words="form"
          @focus="onFocus"
          @blur="onBlur"
        />
      </div>
      <p class="t-note">
        <span>{{ note.lead }}</span>{{ note.main }}<span>{{ note.tail }}</span>
      </p>
    </div>
  </section>
</template>

<style scoped>
.try { --focus: var(--g); display: grid; grid-template-columns: minmax(0, 1fr) 432px; grid-template-areas: 'form form' 'view found' 'note note'; gap: 20px; margin-top: 28px; padding: 20px; border-radius: 24px; background: var(--ink); color: #fff }
.t-edit, .t-view { display: contents }
.t-view > .win { grid-area: view; min-width: 0 }
.tabs { display: none }
.t-note { grid-area: note; padding: 0 4px 2px; font-size: 15px; line-height: 1.45; color: #C3CCC6 }

/* the sketch: one page for each kind (components/sketch/), in colours from utils/palette.ts.
   The parts they share sit in :where(), so each kind's own styles win. */
.sk { container: sk / inline-size; height: 588px; overflow: hidden; background: #fff; color: #121513; font-family: var(--k3); font-size: 15px; line-height: 1.45 }
.sk :deep(*) { transition: background-color .25s, color .25s, border-color .25s }
.sk :deep(.k) { height: 100%; animation: kin .45s var(--ease) }
.sk :deep(:where(.kbar)) { display: flex; align-items: center; gap: 24px; min-height: 38px }
.sk :deep(:where(.kbar strong)) { min-width: 0; overflow: hidden; font-size: 18px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap }
.sk :deep(:where(.klinks)) { flex: none; display: flex; gap: 22px; margin-left: auto; font-weight: 500 }
.sk :deep(:where(.kbtns)) { display: flex; flex-wrap: wrap; gap: 10px }
.sk :deep(:where(.kbtn)) { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 22px; border-radius: 8px; background: var(--fill); color: var(--onfill); font-weight: 600; white-space: nowrap }
.sk :deep(:where(.kbtn.o)) { background: transparent; color: var(--deep); box-shadow: inset 0 0 0 1.5px var(--deep) }
@keyframes kin { from { opacity: 0; transform: translateY(14px) } }
@container sk (max-width: 559px) {
  .sk :deep(:where(.klinks)) { display: none }
  .sk :deep(:where(.kbtn)) { min-height: 42px; padding: 0 16px; font-size: 15px }
  .sk :deep(:where(.kbar)) { min-height: 30px }
}

@media (max-width: 1179px) {
  .try { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'form' 'view' 'found' 'note' }
}
@media (max-width: 699px) {
  .try { display: block; margin: 22px -20px 0; padding: 14px; border-radius: 22px }
  .t-edit { display: flex; flex-direction: column }
  .t-view { position: sticky; top: 0; z-index: 3; display: block; margin: -14px -14px 0; padding: 14px 14px 10px; border-radius: 22px 22px 0 0; background: var(--ink) }
  .sk { height: 322px }
  .v-search > .win, .v-link > .win, .v-ai > .win { display: none }
  .tabs { display: flex; gap: 2px; height: 48px; margin-top: 10px; padding: 2px; border-radius: 10px; background: #262D29 }
  .tabs button { flex: 1; border-radius: 7px; color: #fff; font-size: 16px; font-weight: 600 }
  .tabs button[aria-pressed="true"] { background: #fff; color: var(--ink) }
  .t-note { margin-top: 12px; font-size: 14px }
  .t-note span { display: none }
  .typing .sk { height: 168px }
  .typing .tabs { height: 44px; margin-top: 8px }
}
@media (max-width: 699px) and (max-height: 639px) {
  .try:not(.typing) .t-view { position: relative }
}
</style>
