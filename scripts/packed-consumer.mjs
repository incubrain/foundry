#!/usr/bin/env node
// Packed-consumer check: builds what an npm install of the layer actually ships.
//
//   pnpm smoke:packed [--keep] [--dir=<path>] [--nuxt=<version>]
//
// Packs layer/, installs the tarball into a throwaway consumer outside the workspace (a live,
// a draft and a scheduled post in the fixture content source), runs `nuxt build`, starts the
// built server and checks the /llms.txt and /llms-full.txt it answers. Installed from a tarball, Nitro registers the layer's plugins in a different
// order than in the workspace (product-validator-m0s.45), so the workspace tests cannot see this.
// First prepares a second consumer that locks an older @nuxt/content (product-validator-m0s.47).
// Setup steps stop at the first failure; every output check is then reported with expected vs
// actual. Exit 1 on any fail. A temp work dir is removed on success unless --keep; a --dir is kept.

import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, openSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Recorder, parseArgs } from './lib/smoke-common.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const { flags } = parseArgs(process.argv.slice(2))
const ownDir = typeof flags.dir !== 'string'
const work = ownDir ? mkdtempSync(join(tmpdir(), 'foundry-packed-')) : resolve(flags.dir)
if (!relative(root, work).startsWith('..')) {
  console.error(`Refusing --dir inside the workspace (${work}): pnpm would install it as a workspace package.`)
  process.exit(2)
}

const POSTS = {
  live: { slug: 'packed-live', publishAt: '2026-01-01T00:00:00Z' },
  draft: { slug: 'packed-draft', publishAt: '2026-01-01T00:00:00Z', draft: true },
  scheduled: { slug: 'packed-scheduled', publishAt: '2099-01-01T00:00:00Z' },
}

function step(name, cmd, args, cwd, log) {
  const started = Date.now()
  const run = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=4096' } })
  writeFileSync(join(work, log), `${run.stdout ?? ''}\n${run.stderr ?? ''}`)
  if (run.status === 0) {
    console.log(`ok    ${name} (${Math.round((Date.now() - started) / 1000)}s)`)
    return
  }
  console.error(`FAIL  ${name}: \`${cmd} ${args.join(' ')}\` exited ${run.status ?? run.signal} in ${cwd}`)
  console.error(`${run.stderr || run.stdout}`.trim().split('\n').slice(-15).join('\n'))
  console.error(`Full log: ${join(work, log)}`)
  process.exit(1)
}

// 1. Pack the layer exactly as `pnpm layer:publish` would.
const packDir = join(work, 'pack')
rmSync(packDir, { recursive: true, force: true })
mkdirSync(packDir, { recursive: true })
step('pack layer', 'pnpm', ['pack', '--pack-destination', packDir], join(root, 'layer'), 'pack.log')
const tarball = readdirSync(packDir).find(f => f.endsWith('.tgz'))
if (!tarball) {
  console.error(`FAIL  pack layer: no .tgz in ${packDir}`)
  process.exit(1)
}

// What a new site gets. Not the workspace's pinned Nuxt: without this repo's lockfile, 4.5.2 and
// 4.6.4 resolve a newer rolldown that fails their build (seen 16 Dec 2026, unrelated to the layer).
const nuxtVersion = typeof flags.nuxt === 'string' ? flags.nuxt : 'latest'
const consumerPackage = (name, extraDependencies = {}) => JSON.stringify({
  name,
  private: true,
  type: 'module',
  dependencies: {
    '@incubrain/foundry': `file:${join(packDir, tarball)}`,
    'nuxt': nuxtVersion,
    ...extraDependencies,
  },
}, null, 2)
const writeConsumer = (dir, consumerFiles) => {
  for (const [file, body] of Object.entries(consumerFiles)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), body)
  }
}

// 2. A consumer locking an older @nuxt/content, as incubrain-website does: two copies are installed
// and Nuxt runs the site's. Preparing it loads the layer's content.config.ts, which has to work
// through that same copy. Strict install, so the layer keeps its own copy.
const locked = join(work, 'consumer-locked')
writeConsumer(locked, {
  'package.json': consumerPackage('foundry-packed-consumer-locked', { '@nuxt/content': '3.12.0' }),
  'nuxt.config.ts': `export default defineNuxtConfig({\n  extends: ['@incubrain/foundry'],\n})\n`,
})
step('install locked consumer', 'pnpm', ['install', '--prefer-offline'], locked, 'locked-install.log')
step('nuxt prepare, site locks an older @nuxt/content', 'pnpm', ['exec', 'nuxt', 'prepare'], locked, 'locked-prepare.log')

// 3. A blog consumer shaped like drewmacgibbon.com (extends the layer, blog on, hoisted install),
// with its posts in the fixture source, so the check needs no CMS. Its Google font with fixed
// weights is what @nuxt/fonts 1 with nuxt-og-image 6 cannot build (product-validator-xdo).
const site = join(work, 'consumer')
const posts = Object.entries(POSTS).map(([kind, post]) => {
  const marker = `PACKED-${kind.toUpperCase()}`
  return { ...post, title: `${marker}-TITLE`, description: `${marker}-DESCRIPTION`, html: `<p>${marker}-BODY</p>` }
})
writeConsumer(site, {
  'package.json': consumerPackage('foundry-packed-consumer'),
  '.npmrc': 'shamefully-hoist=true\n',
  'nuxt.config.ts': `export default defineNuxtConfig({\n  extends: ['@incubrain/foundry'],\n  foundry: { blog: { enabled: true }, content: { source: 'fixture' } },\n  fonts: { families: [{ name: 'EB Garamond', provider: 'google', weights: [400, 500], global: true }] },\n})\n`,
  'content.fixture.json': JSON.stringify({ posts }, null, 2),
  'content/pages/index.md': '---\ntitle: Packed consumer\n---\n\nPacked consumer home.\n',
})

// 4. Install and build.
step('install tarball', 'pnpm', ['install', '--prefer-offline'], site, 'install.log')
step('nuxt build', 'pnpm', ['exec', 'nuxt', 'build'], site, 'build.log')

// 5. Serve the build and read both files from it: posts go live between deploys, so a blog
// site renders them per request instead of prerendering them.
const port = await new Promise((done, fail) => {
  const probe = createServer().once('error', fail).listen(0, '127.0.0.1', () => {
    const { port } = probe.address()
    probe.close(() => done(port))
  })
})
const serverLog = openSync(join(work, 'server.log'), 'w')
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  cwd: site,
  env: { ...process.env, HOST: '127.0.0.1', PORT: String(port) },
  stdio: ['ignore', serverLog, serverLog],
})
process.on('exit', () => server.kill())
const read = async (name) => {
  for (const until = Date.now() + 30_000; Date.now() < until && server.exitCode === null;) {
    const res = await fetch(`http://127.0.0.1:${port}/${name}`, { redirect: 'manual' }).catch(() => null)
    if (res) return res.ok ? res.text() : null
    await new Promise(done => setTimeout(done, 250))
  }
  return null
}
const txt = await read('llms.txt')
const full = await read('llms-full.txt')
const home = await read('')
server.kill()
const rec = new Recorder()
const check = (id, name, ok, expected, actual) => rec.add(id, name, ok ? 'pass' : 'fail', expected, actual)
const hiddenMentions = text => ['draft', 'scheduled'].flatMap(kind =>
  [POSTS[kind].slug, `PACKED-${kind.toUpperCase()}`].filter(needle => text.includes(needle)))

check('txt-exists', 'llms.txt served', txt !== null, 'GET /llms.txt 200', txt === null ? `no 200, see ${join(work, 'server.log')}` : `${txt.length} bytes`)
check('full-exists', 'llms-full.txt served', full !== null, 'GET /llms-full.txt 200', full === null ? `no 200, see ${join(work, 'server.log')}` : `${full.length} bytes`)
if (txt !== null) {
  const liveLinks = [...txt.matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]).filter(href => href.includes(POSTS.live.slug))
  check('txt-live', 'llms.txt links the live post once, at its /raw route',
    liveLinks.length === 1 && new URL(liveLinks[0], 'http://x').pathname === `/raw/blog/${POSTS.live.slug}.md`,
    `[…/raw/blog/${POSTS.live.slug}.md]`, JSON.stringify(liveLinks))
  check('txt-hidden', 'llms.txt never mentions the draft or scheduled post', hiddenMentions(txt).length === 0, '[]', JSON.stringify(hiddenMentions(txt)))
}
if (full !== null) {
  check('full-live', 'llms-full.txt carries the live post', full.includes('PACKED-LIVE-BODY'), 'PACKED-LIVE-BODY', full.includes('PACKED-LIVE-BODY') ? 'present' : 'absent')
  check('full-hidden', 'llms-full.txt never mentions the draft or scheduled post', hiddenMentions(full).length === 0, '[]', JSON.stringify(hiddenMentions(full)))
  // Chunks are joined with '\n\n'; an empty one shows as a blank run at the start, middle or end.
  const blank = full.match(/^\s*\n\n|\n\n[ \t]*\n\n|\n\n\s*$/)
  check('full-chunks', 'llms-full.txt has no empty chunk', !blank, 'no blank chunk', blank ? `blank run at offset ${blank.index}: ${JSON.stringify(full.slice(Math.max(0, blank.index - 20), blank.index + blank[0].length + 20))}` : 'none')
}
// Here `/` is a content page. A site with its own index.vue, like the playground, gets the name free.
const schema = [...(home ?? '').matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap(m => JSON.parse(m[1])['@graph'] ?? [])
const crumbs = schema.find(node => [node['@type']].flat().includes('BreadcrumbList'))?.itemListElement ?? []
check('crumb-home', 'the first breadcrumb of a content home page has a name', crumbs[0]?.name === 'Home', 'Home', JSON.stringify(crumbs[0] ?? null))

for (const c of rec.checks) {
  console.log(`${c.status === 'pass' ? 'ok   ' : 'FAIL '} ${c.name}${c.status === 'pass' ? '' : `\n      expected ${c.expected}\n      actual   ${c.actual}`}`)
}
const { pass, fail } = rec.counts()
console.log(`\n${pass} passed, ${fail} failed — layer ${tarball}`)
if (fail > 0 || flags.keep === true || !ownDir) console.log(`Work dir kept: ${work}`)
else rmSync(work, { recursive: true, force: true })
process.exit(fail > 0 ? 1 : 0)
