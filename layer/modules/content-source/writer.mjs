// Loads a content source's write side (`writer.mjs`) for the foundry-blog CLI and MCP.
// Resolves the source name the way the Nuxt module does: 'payload' / 'fixture' are
// built in, anything else is a folder relative to the site root.
import { existsSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { BlogError } from '../blog/core/errors.mjs'

const BUILT_IN = ['payload', 'fixture']
const HERE = fileURLToPath(new URL('.', import.meta.url))

/** The source name: `--source`, else FOUNDRY_CONTENT_SOURCE, else 'payload'. */
export function sourceName(source, env = process.env) {
  return source || env.FOUNDRY_CONTENT_SOURCE || 'payload'
}

/** Absolute path of a source's writer.mjs. */
export function writerPath(source, root) {
  const folder = BUILT_IN.includes(source)
    ? join(HERE, 'sources', source)
    : isAbsolute(source) ? source : resolve(root, source)
  return join(folder, 'writer.mjs')
}

/** Import the source's writer.mjs and build its writer. The root is passed as FOUNDRY_ROOT. */
export async function loadWriter({ source, root = process.cwd(), env = process.env } = {}) {
  const name = sourceName(source, env)
  const file = writerPath(name, root)
  if (!existsSync(file)) throw new BlogError('invalid', `source "${name}" has no writer.mjs at ${file}`)
  let mod
  try {
    mod = await import(pathToFileURL(file).href)
  }
  catch (error) {
    throw new BlogError('invalid', `source "${name}" writer.mjs failed to load: ${error.message}`)
  }
  if (typeof mod.createWriter !== 'function') {
    throw new BlogError('invalid', `source "${name}" writer.mjs must export createWriter(env)`)
  }
  return mod.createWriter({ ...env, FOUNDRY_ROOT: root })
}

/** A writer's list; a source whose CMS has no list call refuses plainly. */
export function listPosts(writer) {
  if (typeof writer.list !== 'function') throw new BlogError('invalid', `the ${writer.name ?? 'selected'} source cannot list posts; use get <slug>`)
  // A writer answers an array (fixture) or the CMS envelope `{ ok, tenant, posts }` (payload).
  return Promise.resolve(writer.list()).then(list => (Array.isArray(list) ? list : list?.posts ?? []))
}

/** One post: the writer's get, else its status (state, version, preview link). */
export function getPost(writer, slug) {
  return typeof writer.get === 'function' ? writer.get(slug) : writer.status(slug)
}
