import { addServerHandler, addServerPlugin, createResolver, defineNuxtModule } from '@nuxt/kit'
import { defu } from 'defu'
import { INDEXNOW_ENDPOINT, INDEXNOW_KEY_PATH } from './server/utils/indexnow'

export interface IndexNowOptions {
  /** The IndexNow key (8–128 hex chars). Unset = off. Runtime: `NUXT_INDEX_NOW_KEY`. */
  key?: string
  /** Only lastmods this recent count as changed. Default 7 days. */
  lookbackDays?: number
  /** Submission endpoint; the shared api.indexnow.org fans out to every participant. */
  endpoint?: string
}

/**
 * Opt-in IndexNow ping on deploy (product-validator-j9u.3). Default off until
 * a key is set, either here (`indexNow: { key }`) or at runtime via
 * `NUXT_INDEX_NOW_KEY`. Registers the key file route and a server plugin that
 * submits changed sitemap URLs once per boot — see server/plugins/indexnow.ts.
 */
export default defineNuxtModule<IndexNowOptions>({
  meta: { name: 'indexnow', configKey: 'indexNow' },
  defaults: { lookbackDays: 7, endpoint: INDEXNOW_ENDPOINT },
  setup(options, nuxt) {
    const { resolve } = createResolver(import.meta.url)
    const siteUrl = (nuxt.options.site as { url?: string } | undefined)?.url ?? ''
    nuxt.options.runtimeConfig.indexNow = defu(nuxt.options.runtimeConfig.indexNow as object, {
      key: options.key ?? '',
      siteUrl,
      lookbackDays: options.lookbackDays ?? 7,
      endpoint: options.endpoint ?? INDEXNOW_ENDPOINT,
    })
    addServerHandler({ route: INDEXNOW_KEY_PATH, handler: resolve('./server/routes/indexnow-key') })
    addServerPlugin(resolve('./server/plugins/indexnow'))
  },
})
