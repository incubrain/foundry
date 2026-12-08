// The source of a site that reads none (blog off, `foundry.content.pages` off). Layer
// server code imports `#foundry/content-source` unconditionally, so the alias always
// resolves; nothing calls this unless a reader is on.
import { defineContentSource } from '../../runtime/types'

export default defineContentSource({
  name: 'none',
  listPosts: async () => [],
  getPost: async () => null,
})
