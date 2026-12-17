<script setup lang="ts">
export interface ServiceWords {
  links: string[]
  text: string
  book: string
  pick: string
  time: string
  week: string[]
  ask: string
  facts: { label: string, value: string }[]
}

// The try-it's sketch of a service's site: a day to pick and booking on WhatsApp.
defineProps<{ words: ServiceWords }>()
const sketch = useSketch()
const DAYS = 28
const CHOSEN = 16
</script>

<template>
  <div class="k k-service">
    <div class="kbar">
      <strong>{{ sketch.name }}</strong><span class="klinks"><span
        v-for="link in words.links"
        :key="link"
      >{{ link }}</span></span>
    </div>
    <div class="ks-body">
      <div class="ks-say">
        <p
          class="kh"
          data-fit="60,24,250"
          data-fit-s="30,15,100"
        >
          {{ sketch.line }}
        </p>
        <p class="ks-p">
          {{ words.text }}
        </p>
        <p class="kbtns">
          <span class="kbtn">{{ words.book }}</span>
        </p>
      </div>
      <div class="ks-cal">
        <p class="ks-t">
          <b>{{ words.pick }}</b><span>{{ words.time }}</span>
        </p>
        <div class="ks-w">
          <i
            v-for="(day, i) in words.week"
            :key="i"
          >{{ day }}</i>
        </div>
        <div class="ks-d">
          <i
            v-for="day in DAYS"
            :key="day"
            :class="{ on: day === CHOSEN }"
          >{{ day }}</i>
        </div>
        <p class="kbtn">
          {{ words.ask }}
        </p>
      </div>
    </div>
    <div class="ks-foot">
      <p
        v-for="fact in words.facts"
        :key="fact.label"
      >
        <b>{{ fact.label }}</b>{{ fact.value }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.k-service { display: flex; flex-direction: column; background: var(--tint); font-family: var(--k4) }
.k-service .kbar { min-height: 66px; padding: 14px 32px; background: var(--c); color: var(--on); font-size: 16px; box-shadow: inset 0 -1px 0 var(--rule) }
.k-service .kbar strong { font-size: 21px; font-weight: 800; letter-spacing: -.03em }
.ks-body { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr) 336px; gap: 36px; align-items: center; min-height: 0; padding: 0 32px }
.ks-say { display: flex; flex-direction: column; gap: 20px; min-width: 0 }
.k-service .kh { font-size: 52px; font-weight: 800; line-height: .98; letter-spacing: -.04em; color: var(--deep); text-wrap: balance }
.ks-p { max-width: 360px; font-size: 17px }
.k-service .kbtn { border-radius: 24px; font-size: 16px; font-weight: 700 }
.ks-cal { padding: 20px 20px 18px; border-radius: 20px; background: #fff; box-shadow: 0 18px 36px -18px rgba(11, 13, 12, .35) }
.ks-t { display: flex; justify-content: space-between; align-items: baseline; padding: 0 6px 10px; font-size: 15px }
.ks-t b { font-size: 20px; letter-spacing: -.02em }
.ks-w, .ks-d { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center }
.ks-w i, .ks-d i { font-size: 15px; font-style: normal; line-height: 40px }
.ks-w i { font-size: 13px; line-height: 26px; color: #59625C }
.ks-d i { font-weight: 600 }
.ks-d i.on { width: 40px; margin: 0 auto; border-radius: 50%; background: var(--fill); color: var(--onfill) }
.ks-cal > .kbtn { display: flex; margin-top: 12px }
.ks-foot { display: grid; grid-template-columns: repeat(3, 1fr); padding: 0 32px; background: #fff }
.ks-foot p { display: flex; gap: 10px; padding: 15px 0 }

@container sk (max-width: 559px) {
  .k-service .kbar { min-height: 48px; padding: 8px 18px }
  .k-service .kbar strong { font-size: 18px }
  .ks-body { grid-template-columns: 1fr; gap: 12px; align-content: space-between; padding: 14px 18px 0 }
  .ks-say { gap: 12px }
  .ks-cal { padding: 10px 14px 2px; border-radius: 16px 16px 0 0 }
  .ks-t { padding: 0 4px 2px }
  .ks-t b { font-size: 17px }
  .ks-d i { line-height: 34px }
  .ks-d i.on { width: 34px }
  .ks-w i { line-height: 22px }
  .ks-p, .ks-d i:nth-child(-n+14), .ks-d i:nth-child(n+22), .ks-cal > .kbtn, .ks-foot { display: none }
}
@media (max-width: 699px) {
  .typing .ks-cal, .typing .ks-p, .typing .ks-say .kbtns { display: none }
  .typing .ks-body { align-content: center }
}
</style>
