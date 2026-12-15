<script setup lang="ts">
// Errors thrown after first load: one from an event handler, one from a component
// that mounts late. Neither may replace this page with the error page.
const showBroken = ref(false)

const throwInHandler = () => {
  throw new Error('thrown in a click handler')
}

const Broken = defineComponent({
  setup() {
    throw new Error('thrown in a late component')
  },
  render: () => null,
})
</script>

<template>
  <div>
    <h1>Vue error fixture</h1>
    <button
      data-testid="throw-in-handler"
      @click="throwInHandler"
    >
      Throw in a handler
    </button>
    <button
      data-testid="mount-broken"
      @click="showBroken = true"
    >
      Mount a broken component
    </button>
    <Broken v-if="showBroken" />
  </div>
</template>
