// The refusal every foundry-blog writer throws (the git store, a source's writer.mjs).
// The CLI and MCP print it as `{ ok: false, error: code, message, ...extra }`.

/**
 * `code` is one of invalid | no-post | record-dirty | unauthorized | unreachable,
 * plus the git store's not-a-repo | wrong-branch | commit-failed | push-failed.
 */
export class BlogError extends Error {
  constructor(code, message, extra = {}) {
    super(message)
    this.code = code
    this.extra = extra
  }
}
