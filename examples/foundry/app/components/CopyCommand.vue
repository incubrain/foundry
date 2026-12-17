<script setup lang="ts">
export interface CopyWords {
  copy: string
  copied: string
  selected: string
  copiedSaid: string
  selectedSaid: string
}

// The install command as a button that copies it. Where the page has no clipboard
// (not served over https), it selects the command so it can be copied by hand.
const props = defineProps<{ command: string, words: CopyWords, target: string, big?: boolean }>()

const code = ref<HTMLElement | null>(null)
const { copy, copied, isSupported } = useClipboard({ copiedDuring: 2200 })
const selected = ref(false)
const { start: unselectLater } = useTimeoutFn(() => (selected.value = false), 6000, { immediate: false })

function onCopy() {
  if (isSupported.value) return copy(props.command)
  if (code.value) window.getSelection()?.selectAllChildren(code.value)
  selected.value = true
  unselectLater()
}

const word = computed(() => (copied.value ? props.words.copied : selected.value ? props.words.selected : props.words.copy))
const said = computed(() => (copied.value ? props.words.copiedSaid : selected.value ? props.words.selectedSaid : ''))
</script>

<template>
  <button
    type="button"
    class="cmd"
    :class="{ big }"
    :data-signal-target="target"
    @click="onCopy"
  >
    <code ref="code">{{ command }}</code><span class="cw">{{ word }}</span>
  </button>
  <span
    class="vh"
    role="status"
  >{{ said }}</span>
</template>

<style scoped>
.cmd { display: inline-flex; align-items: center; justify-content: space-between; gap: 20px; min-height: 54px; padding: 0 7px 0 20px; border-radius: 10px; background: var(--ink); color: #fff; font-size: 15px }
code { font-family: var(--mono); font-stretch: 80%; letter-spacing: -.01em }
.cw { display: inline-flex; align-items: center; justify-content: center; min-width: 84px; height: 40px; border-radius: 6px; background: var(--g); color: var(--ink); font-weight: 600; font-size: 15px; transition: background .18s }
.cmd:hover .cw { background: #6BE873 }
.big { width: 100%; min-height: 72px; margin-top: 10px; padding: 0 10px 0 24px; background: #262D29; font-size: 19px }
.big .cw { min-width: 104px; height: 52px; font-size: 17px }

@media (max-width: 1179px) {
  .big { max-width: 600px }
}
@media (max-width: 699px) {
  .cmd { width: 100%; padding-left: 16px }
  .big { min-height: 56px; padding: 0 7px 0 16px; font-size: 14.5px }
  .big .cw { min-width: 80px; height: 42px; font-size: 15px }
}
</style>
