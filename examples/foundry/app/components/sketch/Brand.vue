<script setup lang="ts">
export interface BrandWords {
  links: string[]
  hello: string
  email: string
  join: string
  tile: string
}

// The try-it's sketch of a brand's site: the name as large as it goes, then tiles.
defineProps<{ words: BrandWords }>()
const sketch = useSketch()
</script>

<template>
  <div class="k k-brand">
    <div class="kb-top">
      <div class="kbar">
        <span class="klinks"><span
          v-for="link in words.links"
          :key="link"
        >{{ link }}</span></span><span class="kb-hi">{{ words.hello }}</span>
      </div>
      <p
        class="kb-name"
        data-fit="300,34,236"
        data-fit-s="150,22,104"
      >
        {{ sketch.name }}
      </p>
      <div class="kb-row">
        <p
          class="kh"
          data-fit="30,17,76"
          data-fit-s="18,14,52"
        >
          {{ sketch.line }}
        </p>
        <p class="kform">
          <span>{{ words.email }}</span><span class="kbtn">{{ words.join }}</span>
        </p>
      </div>
    </div>
    <div class="kb-tiles">
      <div class="kb-a">
        <b>{{ sketch.initials.one }}</b>
      </div>
      <div class="kb-b">
        <span
          v-for="n in 5"
          :key="n"
        >{{ sketch.nameRow }}</span>
      </div>
      <div class="kb-c">
        <span>{{ words.tile }}</span><UIcon
          name="i-lucide-arrow-right"
          class="ico"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.k-brand { display: flex; flex-direction: column; background: var(--c); color: var(--on); font-family: var(--k2) }
.kb-top { flex: 1; display: flex; flex-direction: column; min-height: 0; padding: 20px 30px 24px }
.k-brand .klinks { margin-left: 0; font-weight: 600 }
.kb-hi { margin-left: auto; font-weight: 600 }
.kb-name { margin: auto 0; padding: .03em 0 .1em; font-size: 150px; font-weight: 900; font-stretch: 125%; line-height: .86; letter-spacing: -.055em }
.kb-row { display: flex; align-items: center; justify-content: space-between; gap: 28px }
.k-brand .kh { flex: 1; min-width: 0; font-size: 30px; font-weight: 700; line-height: 1.15; letter-spacing: -.02em }
.kform { flex: none; display: flex; align-items: center; padding: 5px; border-radius: 8px; background: #fff; color: #4A524D; font-size: 15px; box-shadow: 0 0 0 1px rgba(0, 0, 0, .08) }
.kform > span:first-child { padding: 0 46px 0 14px }
.kform .kbtn { min-height: 42px; border-radius: 5px; background: #121513; color: #fff }
.kb-tiles { flex: none; display: grid; grid-template-columns: .8fr 1.5fr .9fr; height: 166px }
.kb-tiles > div { min-width: 0; overflow: hidden }
.kb-a { display: grid; place-items: center; background: var(--tint2); color: var(--deep) }
.kb-a b { font-size: 290px; font-weight: 900; font-stretch: 125%; line-height: .7 }
.kb-b { display: flex; flex-direction: column; justify-content: center; background: var(--on); color: var(--c) }
.kb-b > span { flex: none; display: block; font-size: 52px; font-weight: 900; font-stretch: 125%; line-height: .98; letter-spacing: -.05em; white-space: nowrap }
.kb-b > span:nth-child(even) { margin-left: -90px }
.kb-c { display: flex; align-items: flex-end; justify-content: space-between; padding: 20px 22px; background: var(--shade); color: var(--onshade); font-size: 19px; font-weight: 700 }
.ico { width: 22px; height: 22px }

@container sk (max-width: 559px) {
  .kb-top { padding: 10px 18px 16px }
  .kb-row { flex-direction: column; align-items: stretch; gap: 12px }
  .k-brand .kh { flex: none }
  .kform > span:first-child { flex: 1; padding: 0 10px }
  .kb-hi { margin-left: 0 }
  .k-brand .kbar { justify-content: space-between }
  .k-brand .klinks { display: flex; gap: 16px }
  .k-brand .klinks span:nth-child(n+3) { display: none }
  .kb-tiles { height: 74px }
  .kb-a b { font-size: 120px }
  .kb-b > span { font-size: 30px }
  .kb-c { align-items: center; padding: 12px 14px; font-size: 15px }
}
@media (max-width: 699px) {
  .typing .kb-tiles, .typing .kform { display: none }
}
</style>
