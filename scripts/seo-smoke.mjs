#!/usr/bin/env node
// scripts/seo-smoke.mjs
// Production-build SEO smoke check (product-validator-2q0).
//
// Serves an already-built app's `.output/server/index.mjs` and asserts that an
// SSR-rendered route carries exactly one <meta name="description"> and one
// <meta property="og:description">, each with non-empty content.
//
// Why a production server: when a tree holds two unhead majors (Nuxt < 4.5
// ships @unhead/vue 2, the layer's modules need 3), Nitro copies a single
// top-level `unhead` into .output/server/node_modules. Nuxt's useSeoMeta then
// runs on the wrong core and its flat meta (description, og:*, twitter:*) is
// silently dropped while <title> survives. `nuxt dev` resolves through pnpm's
// real paths and cannot see this.
//
// Usage:  nuxt build <app-dir> && node scripts/seo-smoke.mjs <app-dir> [route] [--expect <file.json>]
// The route (default `/`) must NOT be prerendered: a prerendered page is served
// from .output/public and never exercises the server bundle.
//
// --expect names a JSON file of useSeoMeta values ({ description, ogDescription })
// that the page itself sets. Pass it: @nuxtjs/seo back-fills description from
// site.description and infers og:description, so without exact values a
// dropped useSeoMeta call can still look healthy.

import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { request } from './lib/smoke-common.mjs'

const { positionals, values } = parseArgs({ allowPositionals: true, options: { expect: { type: 'string' } } })
const [appDir, route = '/'] = positionals
const BOOT_TIMEOUT_MS = 30_000

function fail(message) {
  console.error(`seo-smoke: FAIL ${message}`)
  process.exit(1)
}

if (!appDir) fail('usage: node scripts/seo-smoke.mjs <app-dir> [route] [--expect <file.json>]')
const expected = values.expect ? JSON.parse(readFileSync(values.expect, 'utf8')) : {}

const outputDir = resolve(appDir, '.output')
const entry = resolve(outputDir, 'server/index.mjs')
if (!existsSync(entry)) fail(`no production build at ${entry}; run \`nuxt build ${appDir}\` first`)

const stem = route.replace(/^\/+|\/+$/g, '') || 'index'
const prerendered = [`${stem}.html`, `${stem}/index.html`]
  .map(file => resolve(outputDir, 'public', file))
  .find(file => existsSync(file))
if (prerendered) fail(`route ${route} was prerendered (${prerendered}); build without prerendering it (unset CI_PRERENDER) so the server bundle answers`)

const port = await new Promise((done, reject) => {
  const probe = createServer().once('error', reject).listen(0, '127.0.0.1', () => {
    const { port: free } = probe.address()
    probe.close(() => done(free))
  })
})

const server = spawn(process.execPath, [entry], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverLog = ''
server.stdout.on('data', chunk => (serverLog += chunk))
server.stderr.on('data', chunk => (serverLog += chunk))
let exited = false
server.once('exit', () => (exited = true))

function stop(message) {
  server.kill()
  fail(message)
}

const url = `http://127.0.0.1:${port}${route}`
const deadline = Date.now() + BOOT_TIMEOUT_MS
let response = { status: 0 }
while (!response.status) {
  if (exited) stop(`server exited before answering ${url}\n${serverLog.slice(-2000)}`)
  if (Date.now() > deadline) stop(`no answer from ${url} within ${BOOT_TIMEOUT_MS} ms (last: ${response.error})\n${serverLog.slice(-2000)}`)
  response = await request(url, { headers: { accept: 'text/html' }, timeoutMs: 5_000 })
  if (!response.status) await new Promise(done => setTimeout(done, 250))
}

const html = response.text
server.kill()
if (response.status !== 200) fail(`GET ${route}: expected status 200, got ${response.status}`)

const metaTags = html.match(/<meta\b[^>]*>/gi) ?? []
const checks = [
  { attr: 'name', value: 'description', key: 'description' },
  { attr: 'property', value: 'og:description', key: 'ogDescription' },
]

const failures = []
for (const { attr, value, key } of checks) {
  const tags = metaTags.filter(tag => new RegExp(`\\b${attr}=["']${value}["']`, 'i').test(tag))
  const label = `<meta ${attr}="${value}">`
  if (tags.length !== 1) {
    failures.push(`${label}: expected exactly 1, found ${tags.length}`)
    continue
  }
  const content = tags[0].match(/\bcontent=["']([^"']*)["']/i)?.[1] ?? ''
  if (!content.trim()) failures.push(`${label}: expected non-empty content, got ${tags[0]}`)
  else if (expected[key] !== undefined && content !== expected[key]) failures.push(`${label}: expected content "${expected[key]}", got "${content}"`)
}

if (failures.length) {
  const title = /<title>[^<]+<\/title>/i.test(html)
  const hint = title ? '\n<title> is present: this is the two-unhead-majors signature (see product-validator-2q0)' : ''
  fail(`GET ${route}\n  ${failures.join('\n  ')}${hint}`)
}

console.log(`seo-smoke: OK ${route} has one description and one og:description (production server)`)
