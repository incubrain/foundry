import { defineEventHandler } from 'h3'
import { listAllPages } from '../../../../modules/content-source/server/utils/pages'

// GET /api/_foundry/content/pages
// Every page the site serves as `{ path, title, description?, updatedAt?, source }`: Markdown
// pages and, with `foundry.content.pages`, the content source's. Client readers (search,
// navigation) use this instead of reaching the CMS from the browser.
export default defineEventHandler(event => listAllPages(event))
