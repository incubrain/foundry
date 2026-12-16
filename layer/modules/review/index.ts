import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { addPlugin, addVitePlugin, createResolver, defineNuxtModule } from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'
import { isLoopbackOrigin } from './origin'

/** Polaris site review — click an element on the dev site, say what's wrong, the thread lands in Polaris. */
export interface ReviewOptions {
  /** `'dev'` (default) = `nuxt dev` only. `true` forces it on in a build (the gate stays token-only). */
  enabled: boolean | 'dev'
  /** Where Polaris listens. Loopback only: the review token is sent here. */
  origin: string
}

/**
 * The tracer that gives each element its `file:line` (overlay/source.ts). Nuxt DevTools adds it, and Polaris's review mode turns
 * DevTools off for a faster boot — so the review adds the same plugin itself, found through the DevTools package nuxt already
 * installs. Never throws: without it a comment still names its file, only not the line.
 */
async function addTracer(nuxt: Nuxt) {
  try {
    const from = (base: string, id: string) => createRequire(base).resolve(id)
    const site = createRequire(`${nuxt.options.rootDir}/package.json`)
    const devtools = from(from(site.resolve('nuxt/package.json'), '@nuxt/devtools/package.json'), '@nuxt/devtools/package.json')
    const entry = from(devtools, 'vite-plugin-vue-tracer')
    const { VueTracer } = await import(pathToFileURL(entry).href) as typeof import('vite-plugin-vue-tracer')
    const plugin = VueTracer()
    if (plugin) addVitePlugin(plugin, { server: false })
  }
  catch (error) {
    console.warn(`[review] no source lines: the Vue tracer could not be added (${(error as Error).message.split('\n')[0]})`)
  }
}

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
    const devtools = nuxt.options.devtools as boolean | { enabled?: boolean } | undefined
    if (nuxt.options.dev && (typeof devtools === 'object' ? devtools.enabled === false : devtools === false)) await addTracer(nuxt)
    // Framed by Polaris (a loopback parent) only: console, uncaught errors and Ctrl+` go to it. No token needed.
    addPlugin({ src: resolve('./runtime/console.client'), mode: 'client' })
    // The gate is the only other review code every page load runs; the overlay is a lazy chunk behind it.
    addPlugin({ src: resolve('./runtime/gate.client'), mode: 'client' })
  },
})
