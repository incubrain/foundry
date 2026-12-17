<script setup lang="ts">
export interface ProductWords {
  banner: string
  links: string[]
  price: string
  buy: string
  questions: string[]
}

// The try-it's sketch of a product's page: the box, the price and the questions.
defineProps<{ words: ProductWords }>()
const sketch = useSketch()
</script>

<template>
  <div class="k k-product">
    <p class="kp-ban">
      {{ words.banner }}
    </p>
    <div class="kbar">
      <strong>{{ sketch.name }}</strong><span class="klinks"><span
        v-for="link in words.links"
        :key="link"
      >{{ link }}</span></span>
    </div>
    <div class="kp-body">
      <div class="kp-stage">
        <div class="kp-pack two" />
        <div class="kp-pack">
          <b
            data-fit="44,15,190"
            data-fit-s="22,12,84"
          >{{ sketch.name }}</b><span />
        </div>
      </div>
      <div class="kp-buy">
        <p
          class="kh"
          data-fit="46,24,150"
          data-fit-s="24,16,56"
        >
          {{ sketch.name }}
        </p>
        <p class="kp-line">
          {{ sketch.line }}
        </p>
        <p class="kp-price">
          {{ words.price }}
        </p>
        <p class="kbtns">
          <span class="kbtn">{{ words.buy }}</span>
        </p>
        <div class="kp-q">
          <p
            v-for="question in words.questions"
            :key="question"
          >
            <span>{{ question }}</span><i />
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.k-product { display: flex; flex-direction: column; background: #fff }
.kp-ban { background: var(--c); color: var(--on); font-size: 14px; font-weight: 600; line-height: 34px; text-align: center; box-shadow: inset 0 -1px 0 var(--rule) }
.k-product .kbar { min-height: 62px; padding: 12px 32px }
.k-product .kbar strong { font-weight: 800; letter-spacing: -.03em }
.kp-body { flex: 1; display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr); min-height: 0 }
.kp-stage { position: relative; display: grid; place-items: center; overflow: hidden; border-radius: 0 18px 0 0; background: var(--stage) }
.kp-pack { grid-area: 1 / 1; position: relative; display: flex; flex-direction: column; width: 252px; height: 336px; padding: 34px 24px 28px 48px; border-radius: 6px 16px 16px 6px; background: var(--fill); color: var(--onfill); box-shadow: 0 22px 40px -16px rgba(11, 13, 12, .45) }
.kp-pack::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 24px; border-radius: 6px 0 0 6px; background: rgba(0, 0, 0, .16) }
.kp-pack.two { background: var(--shade); transform: translate(58px, -6px) rotate(9deg) }
.kp-pack b { display: block; width: 100%; font-size: 44px; font-weight: 800; line-height: .98; letter-spacing: -.045em }
.kp-pack > span { width: 44px; height: 44px; margin-top: auto; border: 6px solid currentColor; border-radius: 50% }
.kp-buy { display: flex; flex-direction: column; min-width: 0; padding: 22px 34px 14px }
.k-product .kh { font-size: 46px; font-weight: 800; line-height: 1; letter-spacing: -.045em }
.kp-line { margin-top: 12px; font-size: 18px; line-height: 1.4; color: #38403B; overflow-wrap: anywhere }
.long .kp-line { font-size: 16px }
.long .kp-q p:last-child { display: none }
.kp-price { margin: 18px 0 14px; font-size: 24px; font-weight: 700; letter-spacing: -.02em }
.kp-buy .kbtns { display: block }
.kp-buy .kbtn { width: 100%; min-height: 52px; border-radius: 12px; font-size: 17px }
.kp-q { margin-top: auto }
.kp-q p { display: flex; align-items: center; justify-content: space-between; min-height: 42px; border-top: 1px solid #DDE2DE; font-weight: 500 }
.kp-q i { flex: none; width: 13px; height: 13px; background: linear-gradient(currentColor, currentColor) center / 100% 2px no-repeat, linear-gradient(currentColor, currentColor) center / 2px 100% no-repeat }

@container sk (max-width: 559px) {
  .k-product .kbar { display: none }
  .kp-ban { line-height: 28px }
  .kp-body { grid-template-columns: 1fr; grid-template-rows: minmax(0, 1fr) auto }
  .kp-stage { border-radius: 0 }
  .kp-pack { width: 132px; height: 168px; margin-top: 22px; padding: 16px 12px 14px 26px; border-radius: 4px 9px 9px 4px }
  .kp-pack::before { width: 13px; border-radius: 4px 0 0 4px }
  .kp-pack.two { transform: translate(34px, 2px) rotate(9deg) }
  .kp-pack > span { width: 22px; height: 22px; border-width: 4px }
  .kp-buy { padding: 12px 18px 14px }
  .kp-line { margin-top: 4px; font-size: 15px }
  .kp-price, .kp-q { display: none }
  .kp-buy .kbtns { margin-top: 10px }
  .kp-buy .kbtn { min-height: 44px }
}
@media (max-width: 699px) {
  .typing .kp-ban, .typing .kp-buy .kbtns { display: none }
  .typing .kp-body { grid-template-columns: 122px minmax(0, 1fr); grid-template-rows: 1fr }
  .typing .kp-pack { width: 84px; height: 118px; margin: 0; padding: 12px 8px 10px 18px }
  .typing .kp-pack.two { transform: translate(18px, 1px) rotate(8deg) }
  .typing .kp-buy { justify-content: center }
}
</style>
