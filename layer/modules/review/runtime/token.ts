// The review token: `?polaris_review=rv_…` on the URL, else the one this tab stored. Null = not a review.
export const KEY = 'polaris_review'
/** Where the walk's changes start, beside the token: a commit or a time. */
export const SINCE = 'polaris_since'

export function reviewToken(url = new URL(location.href)): string | null {
  let token = url.searchParams.get(KEY)
  try {
    token ??= sessionStorage.getItem(KEY)
  }
  catch { /* storage blocked (sandboxed frame): the URL is the only source */ }
  return token?.startsWith('rv_') ? token : null
}

/** A start (a token on the URL) says where the changes begin, or that there are none to walk; a later load reads what it left. */
export function reviewSince(url = new URL(location.href)): string | null {
  const given = url.searchParams.get(SINCE)
  try {
    if (given) sessionStorage.setItem(SINCE, given)
    else if (url.searchParams.has(KEY)) sessionStorage.removeItem(SINCE)
    return sessionStorage.getItem(SINCE)
  }
  catch { return given }
}
