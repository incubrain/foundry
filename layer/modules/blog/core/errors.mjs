// The refusal every foundry-blog writer throws (a source's writer.mjs, the CLI, the MCP).
// The CLI and MCP print it as `{ ok: false, error: code, message, ...extra }`.

/**
 * `code` is one of invalid | no-post | record-dirty | unauthorized | unreachable.
 */
export class BlogError extends Error {
  constructor(code, message, extra = {}) {
    super(message)
    this.code = code
    this.extra = extra
  }
}
