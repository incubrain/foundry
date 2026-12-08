#!/usr/bin/env node
/**
 * foundry-launch-check — the discovery launch check (product-validator-j9u.2).
 *
 *   foundry-launch-check <site-url> [--kind <kind>] [--pages /a,/b] [--token <export-token>] [--json]
 *
 * Checks the playbook's Foundry-owned launch items against a built or deployed
 * site and exits 1 if any fail. The checks live in `shared/launch-check.ts`
 * (one checklist module); this shim only loads it through jiti, because Node
 * refuses to strip TypeScript types inside node_modules. jiti is resolved
 * through @nuxt/kit (a layer dependency that depends on it) rather than
 * declared directly: a direct jiti dependency re-splits Nuxt's peer variants
 * in the lockfile.
 * `NUXT_SIGNAL_EXPORT_TOKEN` is read when `--token` is not given.
 */
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const USAGE = 'usage: foundry-launch-check <site-url> [--kind local-lodging|local-service|software|publisher|products] [--pages /a,/b] [--token <export-token>] [--json]'

const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? undefined : args[i + 1]
}
const siteUrl = args.find((arg, i) => !arg.startsWith('--') && !args[i - 1]?.startsWith('--'))

if (!siteUrl || args.includes('--help')) {
  console.error(USAGE)
  process.exit(siteUrl ? 0 : 2)
}

const fromKit = createRequire(createRequire(import.meta.url).resolve('@nuxt/kit'))
const { createJiti } = await import(fromKit.resolve('jiti'))
const jiti = createJiti(fileURLToPath(import.meta.url))
const { runLaunchCheck, formatResults } = await jiti.import('../shared/launch-check.ts')

const results = await runLaunchCheck(siteUrl, {
  kind: flag('kind'),
  pages: flag('pages')?.split(',').map(p => p.trim()).filter(Boolean),
  token: flag('token') ?? process.env.NUXT_SIGNAL_EXPORT_TOKEN,
})

console.log(args.includes('--json') ? JSON.stringify(results, null, 2) : formatResults(results))
process.exit(results.every(result => result.pass) ? 0 : 1)
