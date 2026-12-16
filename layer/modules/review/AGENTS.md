# Review Module — AI Agent Instructions

Polaris site review: the operator opens the dev site with a Polaris `rv_…` token, clicks an
element, says what is wrong, and the thread lands in Polaris. **End review** is the only send.
Dev only (`review.enabled: 'dev'`), operator only, no visitor signal — not part of the signal pipe.

## Rules

- The gate (`runtime/gate.client.ts`) is the only review code a normal page load runs. No token
  (URL `?polaris_review=` or sessionStorage) → nothing fetched, overlay chunk never requested.
- Polaris is loopback only (`origin.ts`); the token is sent nowhere else. All calls live in
  `overlay/api.ts` (`/api/site-review/*`, header `x-site-review-token`). `end()` takes no
  parameters — Polaris decides what runs from the token's site.
- Overlay components stay ≤50 lines (lint-formatted); split into a composable or small child.
- One visible-only poll (`useThreads`) refreshes the site's threads (all routes: the slideover lists them; pins filter
  to this route) and the site's `state`.
- Pins never listen to scroll: `pinAt.ts` puts them in document coordinates (absolute), or fixed inside a fixed
  header. CSS anchor positioning does not resolve from the shadow root — don't reintroduce it.
- Before End review a comment can be edited, deleted or given more context (reply) from the slideover; Polaris
  answers 409 once a run holds it. End review's reply `closed: true` → the page shows "Review sent" and leaves
  (`window.close()`, or `postMessage({type:'polaris-review:ended'})` to a framing Polaris).
- `sitting: 'blocked'` = the fix run left only human-gated work, waiting on a decision in the Polaris Inbox: the pill
  says "Waiting on you — decision in Polaris" and End review stays off (Polaris refuses a second run).
- Framed by a loopback parent (`location.ancestorOrigins[0]`, checked in `runtime/console/parent.ts`),
  `runtime/console.client.ts` (no token needed) posts `{type:'polaris-review:console', level, text, at}` for
  console.log/info/warn/error/debug, uncaught errors and unhandled rejections, and `{type:'polaris-review:drawer'}` on
  Ctrl+`. It posts to that exact origin, never `'*'`; any other parent gets nothing. Formatting is pure in `console/format.ts`.
- Log watcher: with a token (`runtime/token.ts`) the forwarder also taps warn/error (`console/tap.ts`, held until the
  overlay drains it); `overlay/logs.ts` batches those plus one `load` row per page, and `[slow-request]` warns
  (`overlay/slow.ts`, >2 s), to `POST logs` (3 s / 50 rows / pagehide keepalive). Never blocks, recurses or throws.
- End review is two steps (`useEnd`): the first click runs `POST logs/review` ("Reading the logs…", ≤150 s); findings
  (`note: 'logs:…'`, no anchor, a "from logs" chip) open the panel and arm the next click to send; none → it sends.

- Source lines need the Vue tracer. DevTools adds it; Polaris's review mode turns DevTools off, so `index.ts` adds the same plugin,
  from the layer's own dependency (Nuxt 4.7 no longer installs DevTools, so it cannot be borrowed from there).
  Without it a comment names its file but no line.
- The anchor's fields and lengths are Polaris's (`shared/notes/contract.ts`): a new key is dropped there until Polaris keeps it.
  No HTML, no siblings, no image (ruling 2026-12-16).

## File Map

```
layer/modules/review/
├── index.ts, origin.ts        # module setup; pure loopback-origin check
└── runtime/
    ├── console.client.ts      # framed by Polaris → forward console/errors/Ctrl+` (console/: format, forward, parent)
    ├── gate.client.ts         # token check → lazy overlay
    └── overlay/
        ├── api.ts, sitting.ts # Polaris calls; pure state → pill text, canEnd, end outcome
        ├── anchor.ts, source.ts   # build/re-find an element anchor; traced source file:line (or content file), chain, contained components
        ├── look.ts                # opening tag, box, gaps, non-default styles, spaced text — what the agent reads
        ├── useThreads/useAnchors/usePicker/useRecorder/useEnd/useReview.ts
        └── *.vue              # ReviewRoot → PinLayer, PickLayer(PickBox, Composer→NoteBox→MicButton),
                               #   Slideover→SlideCard→CardFoot(CardEditor|CardActions|VerifyBar), ReviewPill→EndReview, Ended
```

Pin states: `queued` → `fixed` (`done_in: fix:<sha>`, status resolved; outranks `moved`) →
`verified` (`done_in: verified:<sha>`). "Reopen" returns a pin to `queued`.
Tests: `playground/test/unit/review-anchor.test.ts`, `review-send.test.ts`, `review-logs.test.ts`.
