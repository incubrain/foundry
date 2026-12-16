// Stdio MCP server over a content-source writer — the same functions the CLI calls.
// stdout is the protocol channel: nothing here may write to it directly.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { getPost, listPosts } from '../../content-source/writer.mjs'
import { BlogError } from './errors.mjs'
import { isSlug, postInputSchema, validatePostInput } from './post.mjs'

async function reply(run) {
  try {
    return { content: [{ type: 'text', text: JSON.stringify(await run()) }] }
  }
  catch (error) {
    const known = error instanceof BlogError
    const body = { ok: false, error: known ? error.code : 'error', message: error.message, ...(known ? error.extra : {}) }
    return { isError: true, content: [{ type: 'text', text: JSON.stringify(body) }] }
  }
}

/** Connect an MCP server for `writer` to stdin/stdout; resolves once connected. */
export async function startMcp(writer) {
  const server = new McpServer({ name: 'foundry-blog', version: '2.0.0' })
  const slug = z.string().refine(isSlug, 'slug must be lowercase letters, digits and single hyphens').describe('post slug')
  const at = z.string().describe('ISO 8601 date or datetime; no offset means UTC')
  const baseVersion = z.string().min(1).max(200).optional().describe('the opaque `version` string you last read; a mismatch is refused as record-dirty')

  server.registerTool('list_posts', {
    description: 'List posts with their state (draft | published | scheduled), newest first.',
  }, () => reply(async () => ({ ok: true, posts: await listPosts(writer) })))

  server.registerTool('get_post', {
    description: 'Read one post: fields, Markdown body, state, version and preview link.',
    inputSchema: { slug },
  }, args => reply(() => getPost(writer, args.slug)))

  server.registerTool('upsert_post', {
    description: 'Create or update a post by slug. Always saves a DRAFT (nothing goes live) and returns a previewUrl to review it. body is Markdown. Pass baseVersion to refuse overwriting a newer edit (record-dirty; also while a scheduled publish for the post is running: retry in a minute). Limits: title 300, body 200,000 characters, 30 tags of 60.',
    inputSchema: postInputSchema().shape,
  }, args => reply(() => {
    const checked = validatePostInput(args)
    if (!checked.ok) throw new BlogError('invalid', checked.message, { issues: checked.issues })
    return writer.upsert(checked.value)
  }))

  server.registerTool('publish_post', {
    description: 'Publish a post now (needs a publisher key on Payload). With a future `at` it schedules instead.',
    inputSchema: { slug, at: at.optional(), baseVersion },
  }, args => reply(() => writer.publish(args.slug, { at: args.at, baseVersion: args.baseVersion })))

  server.registerTool('schedule_post', {
    description: 'Schedule a post to go live at `at` (needs a publisher key on Payload). Calling again moves the time.',
    inputSchema: { slug, at, baseVersion },
  }, args => reply(() => writer.publish(args.slug, { at: args.at, baseVersion: args.baseVersion })))

  server.registerTool('unpublish_post', {
    description: 'Take a post offline now, or at `at`; cancels a pending schedule (needs a publisher key on Payload).',
    inputSchema: { slug, at: at.optional() },
  }, args => reply(() => writer.unpublish(args.slug, { at: args.at })))

  await server.connect(new StdioServerTransport())
  return server
}
