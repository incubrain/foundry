// Cold-start regression (product-validator-m0s.41).
//
// With `experimental.asyncContext` (set by the layer), an island request as the
// FIRST request after boot used to leave the production server unable to render
// any page: every SSR route returned 500 (`NUXT_E1001`, "AsyncLocalStorage is not
// provided") while `/api/_health` stayed 200. `layer/server/plugins/
// async-local-storage.ts` is the fix.
//
// This builds the playground with @nuxt/test-utils `setup()` but does NOT use its
// server: `setup({ server: true })` GETs `/` while waiting for readiness, and a
// page rendered first hides the bug. Here the built server is started by hand,
// readiness is a bare TCP connect, and the island request is the first HTTP
// request the process ever sees.

import { spawn, type ChildProcess } from 'node:child_process'
import { createConnection, createServer } from 'node:net'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// Nuxt's own function, so the hash follows the installed version (4.7 changed how it is made).
import { getIslandHash } from '../../../node_modules/nuxt/dist/app/island-hash.js'
import { setup, useTestContext } from '@nuxt/test-utils/e2e'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  build: true,
  server: false,
  browser: false,
  dev: false,
  // A production build of the playground; the default 120 s is tight under load.
  setupTimeout: 300_000,
})

const HOST = '127.0.0.1'
let server: ChildProcess | undefined
let base = ''
let log = ''

const freePort = () =>
  new Promise<number>((res, rej) => {
    const probe = createServer().once('error', rej).listen(0, HOST, () => {
      const { port } = probe.address() as { port: number }
      probe.close(() => res(port))
    })
  })

const waitForTcp = async (port: number) => {
  for (let i = 0; i < 240; i++) {
    const open = await new Promise<boolean>((res) => {
      const socket = createConnection({ port, host: HOST })
      socket.once('connect', () => {
        socket.end()
        res(true)
      })
      socket.once('error', () => res(false))
    })
    if (open) return
    await new Promise(r => setTimeout(r, 250))
  }
  throw new Error(`server did not open port ${port}\n${log}`)
}

// A component that does not exist: the island handler still renders through the
// app (so it reaches `getSSRRenderer()`) before it answers 404. The URL hash is
// public, so no secret is needed.
const islandPath = () => {
  const name = 'NoSuchComponent'
  return `/__nuxt_island/${name}_${getIslandHash({ name, props: {}, context: {} })}.json`
}

describe('cold start: island request before any page (product-validator-m0s.41)', () => {
  beforeAll(async () => {
    const outputDir = useTestContext().nuxt!.options.nitro.output!.dir!
    const port = await freePort()
    base = `http://${HOST}:${port}`
    server = spawn('node', [resolve(outputDir, 'server/index.mjs')], {
      env: { ...process.env, PORT: String(port), HOST, NODE_ENV: 'test' },
    })
    server.stdout?.on('data', d => (log += d))
    server.stderr?.on('data', d => (log += d))
    await waitForTcp(port)
  })

  afterAll(() => {
    server?.kill()
  })

  it('answers the island request first (404: it reached the renderer)', async () => {
    const res = await fetch(base + islandPath())
    expect(res.status).toBe(404)
  })

  it('still renders pages afterwards', async () => {
    const res = await fetch(`${base}/`)
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('<html')
    expect(log).not.toContain('NUXT_E1001')
  })
})
