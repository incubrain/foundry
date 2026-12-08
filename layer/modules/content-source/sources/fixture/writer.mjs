// The fixture source's write side: a working writer over the site's content.fixture.json
// (the file the fixture read source serves). Same API and result shape as the Payload
// writer, minus keys. A stand-in for tests and the playground.
//
// Dependency-free Markdown: headings, paragraphs, lists, fenced code, quotes, rules,
// emphasis, code spans and links. A real CMS converts properly; this only has to give
// the fixture reader sane HTML.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { BlogError } from '../../../blog/core/errors.mjs'
import { parsePublishAt, validatePostInput } from '../../../blog/core/post.mjs'

const PREVIEW_TOKEN = 'fixture-preview'

const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function inline(text) {
  const spans = []
  let out = escapeHtml(text).replace(/`([^`]+)`/g, (_, code) => `\0${spans.push(`<code>${code}</code>`) - 1}\0`)
  out = out
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => `<a href="${href.replace(/"/g, '&quot;')}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
  return out.replace(/\0(\d+)\0/g, (_, i) => spans[Number(i)])
}

/** Markdown to HTML (see the header note). */
export function markdownToHtml(markdown) {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n')
  const html = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    let m
    if (!line.trim()) {
      i++
      continue
    }
    if (line.startsWith('```')) {
      const code = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++])
      i++
      html.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
    }
    else if ((m = /^(#{1,6})\s+(\S.*)$/.exec(line))) {
      html.push(`<h${m[1].length}>${inline(m[2].trim())}</h${m[1].length}>`)
      i++
    }
    else if (/^(?:-{3,}|\*{3,})\s*$/.test(line)) {
      html.push('<hr>')
      i++
    }
    else if (line.startsWith('>')) {
      const quote = []
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''))
      html.push(`<blockquote>${markdownToHtml(quote.join('\n'))}</blockquote>`)
    }
    else if (/^\s*(?:[-*]|\d+\.)\s+/.test(line)) {
      const tag = /^\s*\d+\./.test(line) ? 'ol' : 'ul'
      const items = []
      while (i < lines.length && /^\s*(?:[-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*(?:[-*]|\d+\.)\s+/, ''))
      html.push(`<${tag}>${items.map(item => `<li>${inline(item)}</li>`).join('')}</${tag}>`)
    }
    else {
      const para = []
      while (i < lines.length && lines[i].trim() && !/^(?:#{1,6}\s|```|>|\s*(?:[-*]|\d+\.)\s+)/.test(lines[i])) para.push(lines[i++].trim())
      html.push(`<p>${inline(para.join(' '))}</p>`)
    }
  }
  return html.join('\n')
}

const iso = date => date.toISOString()

/** `createWriter(env)`: FOUNDRY_CONTENT_FIXTURE, else `<FOUNDRY_ROOT or cwd>/content.fixture.json`. */
/** Versions are opaque strings to callers, as the CMS's are; the counter stays internal. */
const versionOf = post => `fx:${post.version ?? 1}`

export function createWriter(env = process.env) {
  const file = env.FOUNDRY_CONTENT_FIXTURE
    ? resolve(env.FOUNDRY_ROOT || process.cwd(), env.FOUNDRY_CONTENT_FIXTURE)
    : resolve(env.FOUNDRY_ROOT || process.cwd(), 'content.fixture.json')

  function load() {
    if (!existsSync(file)) return { posts: [] }
    try {
      const data = JSON.parse(readFileSync(file, 'utf8'))
      return { ...data, posts: Array.isArray(data.posts) ? data.posts : [] }
    }
    catch (error) {
      throw new BlogError('unreachable', `${file} is not valid JSON: ${error.message}`)
    }
  }

  function save(data) {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.${process.pid}.tmp`
    writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`)
    renameSync(tmp, file)
  }

  function describe(post, now = new Date()) {
    const at = parsePublishAt(post.publishAt)
    const offAt = parsePublishAt(post.unpublishAt)
    const offPending = offAt && offAt > now
    let state = 'draft'
    let scheduled = null
    if (post.draft !== true && at && !(offAt && offAt <= now)) {
      state = at <= now ? 'published' : 'scheduled'
      if (state === 'scheduled') scheduled = { type: 'publish', at: iso(at) }
      else if (offPending) scheduled = { type: 'unpublish', at: iso(offAt) }
    }
    return {
      ok: true,
      slug: post.slug,
      id: post.slug,
      tenant: 'fixture',
      state,
      live: state === 'published',
      version: versionOf(post),
      publishedAt: state === 'draft' ? null : iso(at),
      scheduled,
    }
  }

  const withPreview = post => ({
    ...describe(post),
    previewUrl: `/preview/posts/${post.slug}?token=${PREVIEW_TOKEN}`,
    previewExpiresAt: null,
  })

  function find(data, slug) {
    const post = data.posts.find(p => p.slug === slug)
    if (!post) throw new BlogError('no-post', `no post "${slug}"`)
    return post
  }

  function atOrNow(at) {
    if (at === undefined || at === null || at === '') return null
    const when = parsePublishAt(at)
    if (!when) throw new BlogError('invalid', 'at must be an ISO 8601 date or datetime')
    return when
  }

  function write(data, post) {
    post.version = (post.version ?? 0) + 1
    post.updatedAt = iso(new Date())
    save(data)
    return post
  }

  return {
    async list() {
      return load().posts
        .map(post => describe(post))
        .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || a.slug.localeCompare(b.slug))
    },

    async get(slug) {
      const post = find(load(), slug)
      return {
        ...withPreview(post),
        title: post.title,
        description: post.description ?? null,
        author: post.author ?? null,
        tags: post.tags ?? [],
        body: post.markdown ?? '',
        html: post.html,
      }
    },

    async upsert(input) {
      const checked = validatePostInput(input)
      if (!checked.ok) throw new BlogError('invalid', checked.message, { issues: checked.issues })
      const value = checked.value
      const data = load()
      let post = data.posts.find(p => p.slug === value.slug)
      if (post && value.baseVersion != null && value.baseVersion !== versionOf(post)) {
        throw new BlogError('record-dirty', `"${value.slug}" is at version ${versionOf(post)}, not ${value.baseVersion}`, { version: versionOf(post) })
      }
      if (!post) {
        post = { slug: value.slug, draft: true, publishAt: value.publishAt ?? iso(new Date()) }
        data.posts.push(post)
      }
      post.title = value.title
      post.markdown = value.body
      post.html = markdownToHtml(value.body)
      for (const key of ['description', 'author', 'tags']) {
        if (value[key] === null) delete post[key]
        else if (value[key] !== undefined) post[key] = value[key]
      }
      if (typeof value.publishAt === 'string') post.publishAt = value.publishAt
      return withPreview(write(data, post))
    },

    async publish(slug, { at, baseVersion } = {}) {
      const data = load()
      const post = find(data, slug)
      if (baseVersion != null && baseVersion !== versionOf(post)) {
        throw new BlogError('record-dirty', `"${slug}" is at version ${versionOf(post)}, not ${baseVersion}`, { version: versionOf(post) })
      }
      const when = atOrNow(at)
      const now = new Date()
      post.draft = false
      post.publishAt = iso(when && when > now ? when : now)
      delete post.unpublishAt
      return withPreview(write(data, post))
    },

    async unpublish(slug, { at } = {}) {
      const data = load()
      const post = find(data, slug)
      const when = atOrNow(at)
      if (when && when > new Date()) post.unpublishAt = iso(when)
      else {
        post.draft = true
        delete post.unpublishAt
      }
      return withPreview(write(data, post))
    },

    async status(slug) {
      return withPreview(find(load(), slug))
    },
  }
}
