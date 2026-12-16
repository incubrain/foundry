import { defineNuxtModule, addPlugin, createResolver } from '@nuxt/kit'
import { isLoopbackOrigin } from './origin'

/** Polaris site review — click an element on the dev site, say what's wrong, the thread lands in Polaris. */
export interface ReviewOptions {
  /** `'dev'` (default) = `nuxt dev` only. `true` forces it on in a build (the gate stays token-only). */
  enabled: boolean | 'dev'
  /** Where Polaris listens. Loopback only: the review token is sent here. */
  origin: string
}

export default defineNuxtModule<ReviewOptions>({
  meta: { name: 'review', configKey: 'review' },
  defaults: { enabled: 'dev', origin: 'http://localhost:4317' },
  setup(options, nuxt) {
    if (!(options.enabled === true || (options.enabled === 'dev' && nuxt.options.dev))) return
    if (!isLoopbackOrigin(options.origin)) {
      console.warn(`[review] origin ${options.origin} is not a loopback origin; site review is off`)
      return
    }
    nuxt.options.runtimeConfig.public.review = { origin: options.origin, root: nuxt.options.dev ? nuxt.options.rootDir : '' }
    const { resolve } = createResolver(import.meta.url)
    // Framed by Polaris (a loopback parent) only: console, uncaught errors and Ctrl+` go to it. No token needed.
    addPlugin({ src: resolve('./runtime/console.client'), mode: 'client' })
    // The gate is the only other review code every page load runs; the overlay is a lazy chunk behind it.
    addPlugin({ src: resolve('./runtime/gate.client'), mode: 'client' })
  },
})
