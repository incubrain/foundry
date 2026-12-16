// The review token: `?polaris_review=rv_…` on the URL, else the one this tab stored. Null = not a review.
export const KEY = 'polaris_review'

export function reviewToken(url = new URL(location.href)): string | null {
  let token = url.searchParams.get(KEY)
  try {
    token ??= sessionStorage.getItem(KEY)
  }
  catch { /* storage blocked (sandboxed frame): the URL is the only source */ }
  return token?.startsWith('rv_') ? token : null
}
