#!/usr/bin/env node
// foundry-blog — writes a Foundry site's blog through its content source's writer.mjs.
// Plain ESM (no TypeScript: it runs from node_modules, where Node will not strip types).
//
//   foundry-blog list | get <slug> | upsert (JSON on stdin) | publish <slug> [--at <iso>]
//                | schedule <slug> --at <iso> | unpublish <slug> [--at <iso>] | mcp
//   flags: --source <payload|fixture|folder> (else FOUNDRY_CONTENT_SOURCE, else payload)
//          --root <site root> (default cwd)  --at <iso>  --base-version <n>
//
// stdout is ONE JSON object. Refusals are `{ok:false,error,message,...}` with exit 2.
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { BlogError } from '../modules/blog/core/errors.mjs'
import { getPost, listPosts, loadWriter } from '../modules/content-source/writer.mjs'
import { isSlug, validatePostInput } from '../modules/blog/core/post.mjs'

const OPTIONS = {
  'source': { type: 'string' },
  'root': { type: 'string' },
  'at': { type: 'string' },
  'base-version': { type: 'string' },
}
const USAGE = 'usage: foundry-blog list | get <slug> | status <slug> | upsert | publish <slug> | schedule <slug> --at <iso> | unpublish <slug> | mcp'

async function readStdin() {
  if (process.stdin.isTTY) throw new BlogError('invalid', 'upsert reads a JSON object from stdin')
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  }
  catch (error) {
    throw new BlogError('invalid', `stdin is not valid JSON: ${error.message}`)
  }
}

function need(positionals, what) {
  if (!positionals[1]) throw new BlogError('invalid', `${positionals[0]} needs a ${what}`)
  // The slug goes into a CMS query or a file key: only the shape a post can have.
  if (what === 'slug' && !isSlug(positionals[1])) throw new BlogError('invalid', 'slug must be lowercase letters, digits and single hyphens')
  return positionals[1]
}

/** Validate an upsert input; refuses with the issues. Returns the normalised input. */
function checkUpsert(input) {
  const checked = validatePostInput(input)
  if (!checked.ok) throw new BlogError('invalid', checked.message, { issues: checked.issues })
  return checked.value
}

async function run(argv) {
  let parsed
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true })
  }
  catch (error) {
    throw new BlogError('invalid', error.message)
  }
  const { values, positionals } = parsed
  const command = positionals[0]
  if (!['list', 'get', 'status', 'upsert', 'publish', 'schedule', 'unpublish', 'mcp'].includes(command)) throw new BlogError('invalid', USAGE)

  let baseVersion
  if (values['base-version'] !== undefined) {
    // Opaque: the `version` string a writer returned (payload: "v1:<hex>").
    baseVersion = values['base-version']
    if (!baseVersion) throw new BlogError('invalid', '--base-version needs the version string a previous reply gave')
  }
  const writer = await loadWriter({ source: values.source, root: resolve(values.root ?? process.cwd()), env: process.env })

  switch (command) {
    case 'list': return { ok: true, posts: await listPosts(writer) }
    case 'get': return getPost(writer, need(positionals, 'slug'))
    case 'status': return writer.status(need(positionals, 'slug'))
    case 'upsert': return writer.upsert(checkUpsert(await readStdin()))
    case 'publish': return writer.publish(need(positionals, 'slug'), { at: values.at, baseVersion })
    case 'schedule': {
      const slug = need(positionals, 'slug')
      if (!values.at) throw new BlogError('invalid', 'schedule needs --at <iso>')
      return writer.publish(slug, { at: values.at, baseVersion })
    }
    case 'unpublish': return writer.unpublish(need(positionals, 'slug'), { at: values.at })
    case 'mcp': {
      const { startMcp } = await import('../modules/blog/core/mcp.mjs')
      await startMcp(writer)
      return null
    }
  }
}

try {
  const result = await run(process.argv.slice(2))
  if (result) process.stdout.write(`${JSON.stringify(result)}\n`)
}
catch (error) {
  const known = error instanceof BlogError
  const body = { ok: false, error: known ? error.code : 'error', message: error.message, ...(known ? error.extra : {}) }
  process.stdout.write(`${JSON.stringify(body)}\n`)
  process.exitCode = known ? 2 : 1
}
