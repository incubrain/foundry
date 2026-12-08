/**
 * IndexNow key file (product-validator-j9u.3). Search engines fetch this to
 * verify that a submission came from the host's owner. 404 while no key is
 * configured, so the route is inert on every site that has not opted in.
 */
export default defineEventHandler((event) => {
  const key = (useRuntimeConfig(event).indexNow as { key?: string } | undefined)?.key
  if (!key) throw createError({ statusCode: 404, statusMessage: 'IndexNow is not configured' })
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return key
})
