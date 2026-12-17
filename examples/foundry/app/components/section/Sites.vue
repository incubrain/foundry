<script setup lang="ts">
import type { Picture } from '../attention/Ways.vue'

interface Site { name: string, about: string, host: string, href?: string, desk: Picture, phone: Picture }
interface CarouselWords { label: string, track: string, slide: string, current: string, prev: string, next: string }

// "The parts every website needs are already here", and four sites made with them,
// one at a time in a carousel.
const props = defineProps<{ title: string, list: string, lead: string, carousel: CarouselWords, sites: Site[] }>()

const track = ref<HTMLElement | null>(null)
const { index, go, onKey } = useCarousel(track)
const total = computed(() => props.sites.length)
const fill = (text: string, n: number) => text.replace('{name}', props.sites[n - 1]?.name ?? '').replace('{n}', String(n)).replace('{total}', String(total.value))
</script>

<template>
  <section
    id="sites"
    data-section="sites"
    class="parts sec"
  >
    <div class="wrap">
      <div class="pa-h">
        <h2>{{ title }}</h2>
        <p class="plist">
          {{ list }}
        </p>
      </div>
      <p class="lead p4">
        {{ lead }}
      </p>
      <div
        class="car"
        role="region"
        aria-roledescription="carousel"
        :aria-label="carousel.label"
      >
        <!-- eslint-disable-next-line vuejs-accessibility/no-noninteractive-tabindex -- the track scrolls, so it takes the keys -->
        <div
          ref="track"
          class="track"
          tabindex="0"
          :aria-label="carousel.track"
          @keydown="onKey"
        >
          <figure
            v-for="(site, i) in sites"
            :key="site.name"
            class="slide"
            aria-roledescription="slide"
            :aria-label="fill(carousel.slide, i + 1)"
          >
            <div class="pair">
              <NuxtImg
                class="d"
                v-bind="site.desk"
                sizes="90vw lg:830px"
                loading="lazy"
              />
              <NuxtImg
                class="p"
                v-bind="site.phone"
                sizes="120px lg:240px"
                loading="lazy"
              />
            </div>
            <figcaption>
              <b>{{ site.name }}</b><span>{{ site.about }}</span>
              <a
                v-if="site.href"
                :href="site.href"
              >{{ site.host }}<UIcon
                name="i-lucide-arrow-up-right"
                class="ico"
              /></a>
              <span
                v-else
                class="off"
              >{{ site.host }}</span>
            </figcaption>
          </figure>
        </div>
        <div class="cnav">
          <div class="dots">
            <button
              v-for="(site, i) in sites"
              :key="site.name"
              type="button"
              :aria-label="site.name"
              :aria-pressed="i === index"
              @click="go(i)"
            >
              <i />
            </button>
          </div>
          <p class="cnum">
            {{ fill(carousel.current, index + 1) }}
          </p>
          <button
            type="button"
            class="arr"
            :aria-label="carousel.prev"
            :aria-disabled="index === 0"
            @click="go(index - 1)"
          >
            <UIcon
              name="i-lucide-arrow-left"
              class="ico-l"
            />
          </button>
          <button
            type="button"
            class="arr"
            :aria-label="carousel.next"
            :aria-disabled="index === total - 1"
            @click="go(index + 1)"
          >
            <UIcon
              name="i-lucide-arrow-right"
              class="ico-l"
            />
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.parts { --focus: var(--ink); margin-top: 84px; padding: 68px 0 52px; background: var(--g) }
.pa-h { display: grid; grid-template-columns: minmax(0, 1fr) 560px; gap: 64px; align-items: end }
.plist { font-size: 28px; font-weight: 500; line-height: 1.24; letter-spacing: -.026em }
.p4 { margin-top: 36px; color: var(--ink) }
.car { margin-top: 20px }
.track { position: relative; display: flex; gap: 28px; margin-left: -4px; margin-right: -40px; padding: 4px 40px 4px 4px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-left: 4px; overscroll-behavior-x: contain; scrollbar-width: none }
.track::-webkit-scrollbar { display: none }
.track:focus-visible { outline-offset: -2px }
.slide { flex: 0 0 1080px; min-width: 0; scroll-snap-align: start }
.pair { display: grid; grid-template-columns: 1440fr 416fr; gap: 12px }
.pair img { display: block; width: 100%; height: 100%; border-radius: 12px; object-fit: cover }
figcaption { display: flex; flex-wrap: wrap; gap: 2px 12px; align-items: baseline; margin-top: 14px; font-size: 18px }
figcaption b { font-size: 21px; letter-spacing: -.02em }
figcaption a, .off { margin-left: auto }
figcaption a { display: inline-flex; align-items: center; gap: 3px; min-height: 44px; font-weight: 600; text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 4px }
figcaption a:hover { text-decoration-thickness: 3px }
.ico { width: 18px; height: 18px }
.ico-l { width: 22px; height: 22px }
.cnav { display: flex; align-items: center; gap: 12px; max-width: 1080px; margin-top: 12px }
.arr { flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; background: var(--ink); color: #fff }
.arr:hover { background: #2A332E }
.arr[aria-disabled="true"] { background: transparent; color: var(--ink); box-shadow: inset 0 0 0 1.5px rgba(11, 13, 12, .45); cursor: default }
.dots { display: flex }
.dots button { display: grid; place-items: center; width: 36px; height: 44px }
.dots i { width: 10px; height: 10px; border-radius: 5px; background: rgba(11, 13, 12, .32); transition: width .25s var(--ease), background .2s }
.dots button:hover i { background: rgba(11, 13, 12, .6) }
.dots [aria-pressed="true"] i { width: 26px; background: var(--ink) }
.cnum { margin: 0 auto 0 8px; font-size: 16px; font-weight: 600 }

@media (max-width: 1179px) {
  .pa-h { grid-template-columns: 1fr; gap: 26px }
  .plist { max-width: 640px }
  .slide { flex-basis: calc(100% - 96px) }
  .cnav { max-width: none }
}
@media (max-width: 699px) {
  .parts { margin-top: 44px; padding: 36px 0 28px }
  .pa-h { gap: 14px }
  .plist { font-size: 19px; line-height: 1.26; letter-spacing: -.018em }
  .p4 { margin-top: 14px; font-size: 16px }
  .car { margin-top: 16px }
  .track { gap: 14px; margin-right: -20px; padding-right: 20px }
  .slide { flex-basis: calc(100% - 44px) }
  .pair { position: relative; display: block; padding-bottom: 64px }
  .pair .d { border-radius: 10px }
  .pair .p { position: absolute; right: 10px; bottom: 0; width: 30%; height: auto; aspect-ratio: 420 / 700; object-position: top; border-radius: 10px; box-shadow: 0 0 0 3px var(--g), 0 10px 24px -8px rgba(11, 13, 12, .45) }
  figcaption { flex-direction: column; align-items: flex-start; gap: 0; max-width: 62%; margin-top: -56px; font-size: 15px; line-height: 1.3 }
  figcaption b { font-size: 18px }
  figcaption a, .off { margin-left: 0 }
  figcaption a { min-height: 44px }
  .off { margin-top: 4px }
  .cnav { gap: 4px; margin-top: 10px }
  .arr { width: 46px; height: 46px }
  .dots button { width: 30px }
  .cnum { flex: 1; visibility: hidden }
}
</style>
