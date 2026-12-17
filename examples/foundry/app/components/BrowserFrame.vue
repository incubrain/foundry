<script setup lang="ts">
// A browser window drawn around a page: three dots, its address and an optional note.
defineProps<{ host: string, note?: string }>()
</script>

<template>
  <div class="win">
    <div class="chrome">
      <i /><i /><i /><span class="url">{{ host }}</span><span
        v-if="note"
        class="note"
      >{{ note }}</span>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.win { overflow: hidden; border-radius: 14px; background: #fff; color: var(--ink) }
.chrome { display: flex; align-items: center; gap: 7px; height: 38px; padding: 0 16px; background: #E9EDE9 }
.chrome i { flex: none; width: 10px; height: 10px; border-radius: 50%; background: #BAC4BD }
.url { min-width: 0; margin-left: 12px; overflow: hidden; font-family: var(--mono); font-stretch: 80%; letter-spacing: -.01em; font-size: 12.5px; color: #323A35; text-overflow: ellipsis; white-space: nowrap }
.note { flex: none; margin-left: auto; font-size: 14px; color: #414A45 }

@media (max-width: 699px) {
  .chrome { height: 32px; padding: 0 12px }
  .chrome i { width: 8px; height: 8px }
  .url { margin-left: 6px }
}
</style>
