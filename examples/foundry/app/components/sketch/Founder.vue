<script setup lang="ts">
export interface FounderWords {
  links: string[]
  buttons: string[]
  photo: string
  list: string[]
}

// The try-it's sketch of a founder's own site: initials where the photo goes.
defineProps<{ words: FounderWords }>()
const sketch = useSketch()
</script>

<template>
  <div class="k k-founder">
    <div class="kf-pic">
      <b
        data-fit="158,30,190"
        data-fit-s="84,30,100"
      >{{ sketch.initials.two }}</b><span>{{ words.photo }}</span>
    </div>
    <div class="kf-main">
      <div class="kbar">
        <strong>{{ sketch.name }}</strong><span class="klinks"><span
          v-for="link in words.links"
          :key="link"
        >{{ link }}</span></span>
      </div>
      <div class="kf-say">
        <p
          class="kh"
          data-fit="64,24,264"
          data-fit-s="32,17,118"
        >
          {{ sketch.line }}
        </p>
        <p class="kbtns">
          <span
            v-for="(button, i) in words.buttons"
            :key="button"
            class="kbtn"
            :class="{ o: i > 0 }"
          >{{ button }}</span>
        </p>
      </div>
      <div class="kf-list">
        <p
          v-for="item in words.list"
          :key="item"
        >
          <span>{{ item }}</span><UIcon
            name="i-lucide-arrow-right"
            class="ico"
          />
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.k-founder { display: grid; grid-template-columns: 37% minmax(0, 1fr); background: var(--tint) }
.kf-pic { position: relative; display: grid; place-items: center; background: var(--c); color: var(--on); font-family: var(--k1); box-shadow: inset -1px 0 0 var(--rule) }
.kf-pic b { width: calc(100% - 40px); font-size: 158px; font-weight: 400; line-height: 1; letter-spacing: -.04em; text-align: center; white-space: nowrap }
.kf-pic > span { position: absolute; left: 24px; bottom: 20px; font-family: var(--k3); font-size: 14px }
.kf-main { display: flex; flex-direction: column; min-width: 0; padding: 24px 36px 14px }
.k-founder .kf-main strong { font-family: var(--k1); font-size: 20px; font-weight: 400 }
.kf-say { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 26px; min-height: 0 }
.k-founder .kh { font-family: var(--k1); font-size: 54px; line-height: 1.04; letter-spacing: -.025em; color: var(--deep); text-wrap: balance }
.kf-list p { display: flex; align-items: center; justify-content: space-between; min-height: 42px; border-top: 1px solid var(--rule); font-size: 16px; font-weight: 500 }
.ico { width: 18px; height: 18px }

@container sk (max-width: 559px) {
  .k-founder { grid-template-columns: 1fr; grid-template-rows: 1fr 116px }
  .kf-main { order: -1; padding: 12px 18px 0 }
  .kf-list { display: none }
  .kf-say { gap: 16px }
  .kf-pic b { font-size: 84px }
  .kf-pic > span { left: 18px; bottom: 12px }
}
@media (max-width: 699px) {
  .typing .k-founder { grid-template-rows: 1fr }
  .typing .kf-pic, .typing .kbtns { display: none }
}
</style>
