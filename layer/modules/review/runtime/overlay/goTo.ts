// Going to another page of the site: its own router when it has one, else a full load.
import { samePage } from './places'
import type { ReviewCtx } from './types'

const WENT = 'polaris_review_went'

/** False when the site has no such page. A full load never answers: the walk goes on in the page that loads. */
export async function goTo(ctx: ReviewCtx, page: string): Promise<boolean> {
  if (samePage(location.pathname, page)) {
    sessionStorage.removeItem(WENT)
    return true
  }
  const router = ctx.nuxtApp.$router
  if (router) {
    // A page that is gone answers 404 here, before the site's own error page takes over.
    if (!router.resolve(page).matched.length || !(await fetch(page).then(r => r.ok, () => true))) return false
    await router.push(page).catch(() => {})
    return true
  }
  if (sessionStorage.getItem(WENT) === page) return false // it sent us on to somewhere else: once is enough
  sessionStorage.setItem(WENT, page)
  location.assign(page)
  return new Promise(() => {})
}

export function loadAgain(page: string | undefined) {
  if (!page || samePage(location.pathname, page)) location.reload()
  else location.assign(page)
}
