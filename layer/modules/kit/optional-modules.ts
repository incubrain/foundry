import { pathToFileURL } from 'node:url'
import { installModule } from '@nuxt/kit'
import type { Nuxt } from 'nuxt/schema'
import { resolveModulePath } from 'exsolve'

// Helpers for nuxt.config, not a module: Nuxt auto-registers `modules/*.ts` and
// `modules/*/index.ts`, so this directory has no index.ts.

/**
 * Install each module only when it resolves the way Nuxt itself would load it
 * (from `nuxt.options.modulesDir`, i.e. the consumer's node_modules).
 *
 * For the layer's dev tooling: `@nuxt/eslint`, `@compodium/nuxt` and `@nuxt/hints`
 * are layer devDependencies, and `@nuxt/test-utils` is not a layer dependency at
 * all, so a site that installs just `@incubrain/foundry` + `nuxt` has none of them
 * and a plain string entry fails `nuxt dev` (product-validator-bl0). In this repo
 * they resolve from the workspace root, so nothing changes here.
 */
export const optionalModules = (names: string[]) => async (_options: unknown, nuxt: Nuxt) => {
  const from = nuxt.options.modulesDir.map(dir => pathToFileURL(dir.replace(/\/node_modules\/?$/, '/')))
  for (const name of names) {
    if (resolveModulePath(name, { from, try: true })) await installModule(name, {}, nuxt)
  }
}
