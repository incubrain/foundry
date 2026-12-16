/** Polaris listens on loopback and receives the review token, so no other origin is ever accepted. */
const LOOPBACK = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):\d{1,5}$/

export const isLoopbackOrigin = (origin: string): boolean => LOOPBACK.test(origin)
