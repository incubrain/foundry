<script setup lang="ts">
import type { Picture, WaysWords } from '../attention/Ways.vue'

interface SiteWords {
  land: { step: string, host: string, desk: Picture, phone: Picture }
  book: { step: string, image: Picture, text: string }
}
interface RecordWords {
  step: string
  rows: { label: string, value: string, others?: string[], phone?: boolean }[]
}

// "Getting attention is the job": one visitor finding Udmal, from three ways in, to
// its page, to asking for a weekend, to the record of where they came from.
defineProps<{ title: string, lead: string, ways: WaysWords, site: SiteWords, record: RecordWords }>()
</script>

<template>
  <section
    id="attention"
    data-section="attention"
    class="wrap att sec"
  >
    <div class="att-h">
      <h2>{{ title }}</h2>
      <p class="lead">
        {{ lead }}
      </p>
    </div>

    <div class="path">
      <AttentionWays :words="ways" />
      <svg
        class="join"
        viewBox="0 0 60 600"
        preserveAspectRatio="none"
        aria-hidden="true"
      ><path
        d="M0 100C34 100 26 300 60 300M0 300H60M0 500C34 500 26 300 60 300"
        vector-effect="non-scaling-stroke"
      /></svg>
      <div class="lands">
        <figure class="land">
          <figcaption class="st">
            {{ site.land.step }}
          </figcaption>
          <BrowserFrame :host="site.land.host">
            <NuxtImg
              class="d"
              v-bind="site.land.desk"
              sizes="100vw lg:620px"
              loading="lazy"
            />
            <NuxtImg
              class="p"
              v-bind="site.land.phone"
              sizes="180px"
              loading="lazy"
            />
          </BrowserFrame>
        </figure>
        <svg
          class="join2"
          viewBox="0 0 48 20"
          aria-hidden="true"
        ><path d="M0 10H44M37 3l7 7-7 7" /></svg>
        <figure class="ask">
          <figcaption class="st">
            {{ site.book.step }}
          </figcaption>
          <div class="ph">
            <NuxtImg
              v-bind="site.book.image"
              sizes="180px md:260px"
              loading="lazy"
            />
          </div>
          <p>{{ site.book.text }}</p>
        </figure>
      </div>
    </div>

    <div class="rec">
      <p class="st">
        {{ record.step }}
      </p>
      <dl>
        <div
          v-for="row in record.rows"
          :key="row.label"
          :class="{ ro: row.phone === false }"
        >
          <dt>{{ row.label }}</dt>
          <dd :class="{ src: row.others }">
            <b v-if="row.others">{{ row.value }}</b><template v-else>
              {{ row.value }}
            </template><span
              v-for="other in row.others"
              :key="other"
            >{{ other }}</span>
          </dd>
        </div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
.att { padding-top: 96px }
h2 { margin-left: -7px; font-size: 132px; font-weight: 600; line-height: .95; letter-spacing: -.05em }
.att-h .lead { max-width: 900px; margin-top: 18px }
.path { display: grid; grid-template-columns: 392px 60px minmax(0, 1fr) 52px 252px; align-items: center; margin-top: 40px }
.join { align-self: stretch; width: 100%; height: 100%; fill: none; stroke: var(--ink); stroke-width: 1.5 }
.join2 { width: 100%; height: 20px; fill: none; stroke: var(--ink); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round }
.lands { display: contents }
img { display: block; width: 100%; height: auto }
.land .p { display: none }
.land .win { box-shadow: var(--sh) }
.ask .ph { overflow: hidden; border-radius: 18px; box-shadow: var(--sh) }
.ask > p { margin-top: 14px; font-size: 16px; line-height: 1.4; color: #2B342F }
.rec { display: grid; grid-template-columns: 392px minmax(0, 1fr); gap: 60px; align-items: start; margin-top: 30px; padding-top: 16px; border-top: 1.5px solid var(--ink) }
.rec .st { margin: 4px 0 0 }
.rec dl { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1fr); gap: 32px }
.rec dt { font-size: 15px; color: var(--q) }
.rec dd { margin-top: 4px; font-size: 22px; font-weight: 600; line-height: 1.2; letter-spacing: -.02em }
.src { display: flex; flex-wrap: wrap; gap: 4px 16px }
.src b { border-radius: 2px; background: var(--g); font-weight: 600; box-shadow: 0 0 0 4px var(--g) }
.src span { font-size: 17px; font-weight: 500; color: var(--q) }

@media (max-width: 1439px) and (min-width: 1180px) {
  h2 { font-size: calc(9.7vw - 8px) }
}
@media (max-width: 1179px) {
  h2 { font-size: clamp(50px, 9.5vw, 120px) }
  .path { grid-template-columns: minmax(0, 1fr) 260px; gap: 28px 24px; align-items: start }
  .join, .join2 { display: none }
  .rec { grid-template-columns: 1fr; gap: 12px }
}
@media (max-width: 699px) {
  .att { padding-top: 44px }
  h2 { margin-left: -3px; font-size: 54px; line-height: .94 }
  .att-h .lead { margin-top: 12px }
  .path { display: flex; flex-direction: column; margin-top: 22px }
  .lands { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; align-items: start; margin-top: 10px }
  .lands::after { content: ''; display: block; grid-column: 1 / -1; justify-self: center; width: 14px; height: 22px; margin: 6px 0 -2px; background: var(--ink); clip-path: polygon(43% 0, 57% 0, 57% 62%, 96% 62%, 50% 100%, 4% 62%, 43% 62%) }
  .land :deep(.chrome) { height: 26px }
  .land :deep(.url) { font-size: 12px }
  .land .d { display: none }
  .land .p { display: block; aspect-ratio: 420 / 500; object-fit: cover; object-position: top }
  .ask .ph { border-radius: 14px }
  .ask > p { margin-top: 8px; font-size: 14.5px; line-height: 1.35 }
  .rec { gap: 8px; margin-top: 12px; padding-top: 12px }
  .rec dl { grid-template-columns: 1fr; gap: 6px }
  .rec dl > div { display: grid; grid-template-columns: 86px minmax(0, 1fr); align-items: baseline }
  .rec dl > .ro { display: none }
  .rec dt { font-size: 14px }
  .rec dd { margin: 0; font-size: 18px }
  .src { gap: 2px 12px }
  .src span { font-size: 15px }
}
</style>
