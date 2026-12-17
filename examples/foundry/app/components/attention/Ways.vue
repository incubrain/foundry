<script setup lang="ts">
export interface Picture { src: string, alt: string, width: number, height: number }
export interface WaysWords {
  search: { step: string, host: string, title: string, text: string, claim: string }
  link: { step: string, href: string, image: Picture, title: string, host: string }
  ask: { step: string, question: string, answer: string, cite: string }
}

// Three ways a visitor finds the site: a search, a shared link, an AI assistant.
defineProps<{ words: WaysWords }>()
</script>

<template>
  <ol class="ways">
    <li class="wy">
      <p class="st">
        {{ words.search.step }}
      </p>
      <div>
        <p class="mls-u">
          {{ words.search.host }}
        </p>
        <p class="mls-t">
          {{ words.search.title }}
        </p>
        <p class="mls-d">
          {{ words.search.text }}
        </p>
      </div>
      <p class="rank">
        <b>{{ words.search.claim }}</b>
      </p>
    </li>
    <li class="wy">
      <p class="st">
        {{ words.link.step }}
      </p>
      <a
        class="mog"
        :href="words.link.href"
      >
        <NuxtImg
          v-bind="words.link.image"
          sizes="100px md:172px"
          loading="lazy"
        />
        <span><b>{{ words.link.title }}</b><span>{{ words.link.host }}</span></span>
      </a>
    </li>
    <li class="wy">
      <p class="st">
        {{ words.ask.step }}
      </p>
      <p class="mq">
        {{ words.ask.question }}
      </p>
      <p class="ma">
        {{ words.ask.answer }} <span class="cite">{{ words.ask.cite }}</span>
      </p>
    </li>
  </ol>
</template>

<style scoped>
.ways { display: grid; grid-auto-rows: 1fr; gap: 14px; align-self: stretch }
.wy { position: relative; display: flex; flex-direction: column; justify-content: center; min-width: 0; padding: 18px 22px 20px; border-radius: 18px; background: var(--quiet) }
.mls-u { font-size: 14px; line-height: 1.3 }
.mls-t { margin: 2px 0 4px; font-size: 19px; font-weight: 600; line-height: 1.22; letter-spacing: -.02em }
.mls-d { display: -webkit-box; overflow: hidden; font-size: 15px; line-height: 1.38; color: #39423D; -webkit-line-clamp: 1; -webkit-box-orient: vertical }
.rank { margin-top: 12px; font-size: 16px; line-height: 1.35 }
.rank b { border-radius: 2px; background: var(--g); font-weight: 600; box-shadow: 0 0 0 3px var(--g); -webkit-box-decoration-break: clone; box-decoration-break: clone }
.mog { display: grid; grid-template-columns: 172px minmax(0, 1fr); gap: 16px; align-items: center; text-decoration: none }
.mog img { width: 100%; height: auto; aspect-ratio: 1.91; border-radius: 10px; object-fit: cover }
.mog b { display: block; font-size: 17px; font-weight: 600; line-height: 1.25; letter-spacing: -.015em }
.mog > span > span { display: block; margin-top: 4px; font-size: 15px; color: var(--q) }
.mog:hover b { text-decoration: underline; text-underline-offset: 4px }
.mq { align-self: flex-end; max-width: 88%; padding: 8px 14px; border-radius: 16px 16px 4px 16px; background: var(--ink); color: #fff; font-size: 16px; line-height: 1.35 }
.ma { margin-top: 10px; font-size: 16px; line-height: 1.4 }
.cite { display: inline-block; padding: 0 9px; border-radius: 12px; background: #fff; font-family: var(--mono); font-stretch: 80%; font-size: 13px; line-height: 24px; vertical-align: 1px; box-shadow: inset 0 0 0 1px var(--line) }

@media (max-width: 1179px) {
  .ways { grid-column: 1 / -1; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: auto }
  .wy:last-child { grid-column: 1 / -1 }
}
@media (max-width: 699px) {
  .ways { display: flex; flex-direction: column; gap: 8px }
  .ways::after { content: ''; display: block; align-self: center; width: 14px; height: 22px; margin: 6px 0 -2px; background: var(--ink); clip-path: polygon(43% 0, 57% 0, 57% 62%, 96% 62%, 50% 100%, 4% 62%, 43% 62%) }
  .wy { padding: 13px 16px 15px; border-radius: 16px }
  .mls-u, .mls-d, .ma { display: none }
  .mls-t { font-size: 17px }
  .rank { margin-top: 8px; font-size: 15px }
  .mog { grid-template-columns: 100px minmax(0, 1fr); gap: 12px }
  .mog img { border-radius: 8px }
  .mog b { font-size: 15.5px }
  .mog > span > span { margin-top: 2px; font-size: 14px }
  .mq { padding: 7px 12px; font-size: 15px }
}
</style>
