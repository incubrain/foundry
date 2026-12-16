import { addPlugin, addVitePlugin, createResolver, defineNuxtModule } from '@nuxt/kit'
import { isLoopbackOrigin } from './origin'

/** Polaris site review — click an element on the dev site, say what's wrong, the thread lands in Polaris. */
export interface ReviewOptions {
  /** `'dev'` (default) = `nuxt dev` only. `true` forces it on in a build (the gate stays token-only). */
  enabled: boolean | 'dev'
  /** Where Polaris listens. Loopback only: the review token is sent here. */
  origin: string
}

const isOff = (devtools: unknown) => devtools === false || (devtools as { enabled?: boolean } | undefined)?.enabled === false

export default defineNuxtModule<ReviewOptions>({
  meta: { name: 'review', configKey: 'review' },
  defaults: { enabled: 'dev', origin: 'http://localhost:4317' },
  async setup(options, nuxt) {
    if (!(options.enabled === true || (options.enabled === 'dev' && nuxt.options.dev))) return
    if (!isLoopbackOrigin(options.origin)) {
      console.warn(`[review] origin ${options.origin} is not a loopback origin; site review is off`)
      return
    }
    nuxt.options.runtimeConfig.public.review = { origin: options.origin, root: nuxt.options.dev ? nuxt.options.rootDir : '' }
    const { resolve } = createResolver(import.meta.url)
    // DevTools adds the tracer that gives each element its `file:line` (overlay/source.ts). Polaris's review mode turns DevTools
    // off for a faster boot, so add the same plugin here. Our own dependency: Nuxt 4.7 no longer installs DevTools.
    if (nuxt.options.dev && isOff(nuxt.options.devtools)) {
      const { VueTracer } = await import('vite-plugin-vue-tracer')
      const tracer = VueTracer()
      if (tracer) addVitePlugin(tracer, { server: false })
    }
    // Framed by Polaris (a loopback parent) only: console, uncaught errors and Ctrl+` go to it. No token needed.
    addPlugin({ src: resolve('./runtime/console.client'), mode: 'client' })
    // The gate is the only other review code every page load runs; the overlay is a lazy chunk behind it.
    addPlugin({ src: resolve('./runtime/gate.client'), mode: 'client' })
  },
})
