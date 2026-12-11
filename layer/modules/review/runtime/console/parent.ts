// Posted only to a loopback parent (Polaris), by its exact origin: a page that frames a dev site learns nothing.
import { isLoopbackOrigin } from '../../origin'

export type Framed = Pick<Window, 'parent'> & { location: { ancestorOrigins?: ArrayLike<string> } }

/** The framing window's origin when it is loopback; else null (not framed, unknown, or not Polaris). */
export function parentOrigin(win: Framed): string | null {
  const origin = win.parent === (win as unknown) ? undefined : win.location.ancestorOrigins?.[0]
  return origin && isLoopbackOrigin(origin) ? origin : null
}
