<script setup lang="ts">
import type { Picture } from '../attention/Ways.vue'

interface Fact { title: string, text: string, code: string }
interface Chat {
  question: string
  answer: string
  source: string
  offer: { image: Picture, kind: string, place: string, price: string, per: string, action: string }
  caption: string
}

// "When people ask an AI instead": what Foundry gives assistants, and an answer that uses it.
defineProps<{ title: string, lead: string, facts: Fact[], chat: Chat }>()
</script>

<template>
  <section
    id="ai"
    data-section="ai"
    class="wrap ai-s sec"
  >
    <div class="ai">
      <div class="ai-t">
        <h2>{{ title }}</h2>
        <p class="lead">
          {{ lead }}
        </p>
        <ul class="ai-l">
          <li
            v-for="fact in facts"
            :key="fact.code"
          >
            <b>{{ fact.title }}</b><span>{{ fact.text }}</span><code>{{ fact.code }}</code>
          </li>
        </ul>
      </div>
      <figure class="chat">
        <p class="ch-q">
          {{ chat.question }}
        </p>
        <div class="ch-a">
          <p>{{ chat.answer }}</p>
          <p class="ch-src">
            <span>{{ chat.source }}</span>
          </p>
        </div>
        <div class="offer">
          <NuxtImg
            class="of-i"
            v-bind="chat.offer.image"
            sizes="88px md:104px"
            loading="lazy"
          />
          <div>
            <p class="of-k">
              {{ chat.offer.kind }}
            </p>
            <p class="of-n">
              {{ chat.offer.place }}
            </p>
            <p class="of-p">
              <b>{{ chat.offer.price }}</b> {{ chat.offer.per }}
            </p>
          </div>
          <span class="of-b">{{ chat.offer.action }}</span>
        </div>
        <figcaption>{{ chat.caption }}</figcaption>
      </figure>
    </div>
  </section>
</template>

<style scoped>
.ai-s { padding-top: 84px }
.ai { --focus: var(--g); display: grid; grid-template-columns: minmax(0, 1fr) 620px; gap: 60px; align-items: center; padding: 52px; border-radius: 24px; background: var(--ink); color: #fff }
h2 { font-size: 64px }
.ai .lead { margin-top: 20px; color: #DCE3DE }
.ai-l { margin-top: 26px; border-bottom: 1px solid #3A443E }
.ai-l li { padding: 12px 0 13px; border-top: 1px solid #3A443E; font-size: 17px; line-height: 1.4; color: #C3CCC6 }
.ai-l b { font-weight: 600; color: #fff }
.ai-l code { display: block; margin-top: 3px; font-size: 13px; color: var(--g) }
.chat { padding: 26px 28px 22px; border-radius: 20px; background: #fff; color: var(--ink) }
.ch-q { width: fit-content; max-width: 82%; margin-left: auto; padding: 10px 16px; border-radius: 18px 18px 4px 18px; background: var(--quiet); font-size: 17px; line-height: 1.4 }
.ch-a { margin-top: 18px }
.ch-a p { font-size: 17px; line-height: 1.55 }
.ch-src { margin-top: 10px }
.ch-src span { display: inline-block; padding: 0 9px; border-radius: 12px; background: #fff; font-family: var(--mono); font-stretch: 80%; font-size: 13px; line-height: 24px; vertical-align: 1px; box-shadow: inset 0 0 0 1px var(--line) }
.offer { display: grid; grid-template-columns: 104px minmax(0, 1fr) auto; gap: 16px; align-items: center; margin-top: 18px; padding: 10px 14px 10px 10px; border-radius: 16px; box-shadow: inset 0 0 0 1.5px var(--line) }
.of-i { width: 104px; height: 104px; border-radius: 10px; object-fit: cover }
.of-k { font-size: 18px; font-weight: 600; line-height: 1.2; letter-spacing: -.015em }
.of-n { margin-top: 2px; font-size: 15px; color: var(--q) }
.of-p { margin-top: 6px; font-size: 15px }
.of-p b { font-size: 22px; font-weight: 600; letter-spacing: -.02em }
.of-b { display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border-radius: 22px; background: var(--ink); color: #fff; font-size: 15px; font-weight: 600; white-space: nowrap }
figcaption { margin-top: 16px; font-size: 14px; line-height: 1.4; color: var(--q) }

@media (max-width: 1379px) and (min-width: 1180px) {
  .ai { grid-template-columns: minmax(0, 1fr) 540px; gap: 44px; padding: 44px }
  h2 { font-size: 56px }
}
@media (max-width: 1179px) {
  .ai { grid-template-columns: 1fr; gap: 36px; padding: 40px }
  h2 { font-size: 60px }
}
@media (max-width: 699px) {
  .ai-s { padding-top: 36px }
  .ai { display: flex; flex-direction: column; gap: 0; margin: 0 -20px; padding: 28px 20px 22px; border-radius: 22px }
  .ai-t { display: contents }
  .ai-l { order: 2 }
  h2 { font-size: 40px }
  .ai .lead { margin-top: 12px }
  .chat { margin-top: 20px; padding: 16px 16px 14px; border-radius: 16px }
  .ch-q { padding: 8px 13px; font-size: 15px }
  .ch-a { margin-top: 12px }
  .ch-a p { font-size: 15px; line-height: 1.5 }
  .ch-src { margin-top: 8px }
  .offer { grid-template-columns: 88px minmax(0, 1fr); grid-template-rows: auto auto; gap: 4px 12px; margin-top: 12px; padding: 8px }
  .of-i { grid-row: 1 / 3; width: 88px; height: 100%; min-height: 88px; border-radius: 8px }
  .of-k { font-size: 16px }
  .of-n { font-size: 13.5px }
  .of-p { margin-top: 2px; font-size: 14px }
  .of-p b { font-size: 19px }
  .of-b { justify-self: start; min-height: 44px; padding: 0 14px; font-size: 14px }
  figcaption { margin-top: 10px; font-size: 13px }
  .ai-l { margin-top: 16px }
  .ai-l li { padding: 8px 0 9px; font-size: 15px; line-height: 1.35 }
  .ai-l li > span, .ai-l code { display: none }
}
</style>
