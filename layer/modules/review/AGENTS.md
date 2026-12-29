# Review Module — AI Agent Instructions

Polaris site review: the operator opens the dev site with a Polaris `rv_…` token, clicks an
element, says what is wrong, and the thread lands in Polaris. When fixes or changes wait, the overlay walks the operator
through them on the page. **Finish review** is the only send.
Dev only (`review.enabled: 'dev'`), operator only, no visitor signal — not part of the signal pipe.

## Rules

- The gate (`runtime/gate.client.ts`) is the only review code a normal page load runs. No token
  (URL `?polaris_review=` or sessionStorage) → nothing fetched, overlay chunk never requested.
- Polaris is loopback only (`origin.ts`); the token is sent nowhere else. All calls live in
  `overlay/api.ts` (`/api/site-review/*`, header `x-site-review-token`). `end()` takes no
  parameters — Polaris decides what runs from the token's site.
- Overlay components stay ≤50 lines (lint-formatted); split into a composable or small child.
- One card, bottom centre (`TourCard`), is the only surface besides the pins and the pill: a stop of the walk, its last
  screen, or one of the operator's own comments. No side panel, no Reload button. Every label is true, every button acts.
- The walk (`useWalk`): fixes to check, then `GET changes?since=` (`?polaris_since=`, kept beside the token by `token.ts`; none →
  comments only). Its ids, place and answers live in sessionStorage. "Looks right" → `verify ok`; "Iterate" → `verify reopen`
  with the note, or for a change a new comment that names it. It opens by itself, never over a comment being written.
- A stop's place (`usePlace`): go to its page (the site's router, else location), find the element, centre it above the card, ring
  it (`Ring`, follows every frame, never catches a click). A comment an agent worked on may be found rewritten
  (`findAnchor(…, changed)`); a change by its `lines`, then its component, then its page (`places.ts`). Say when it is gone,
  hidden, or never had one place — never ring a guess, and most of a page is not a place.
- A fix that landed after the page loaded and brought no hot update reloads the page once, before its stop (`useFresh`).
- Keys (`useKeys`) act only while nothing is typed. Finishing is a click, never a key.
- One visible-only poll (`useThreads`) refreshes the site's threads (all routes; pins filter to this route) and its `state`.
  A failed poll keeps what was known.
- Pins never listen to scroll: `pinAt.ts` puts them in document coordinates (absolute), or fixed inside a fixed
  header. CSS anchor positioning does not resolve from the shadow root — don't reintroduce it.
- Until it is sent a comment can be edited, deleted or given more context (reply) from the card; Polaris answers 409 once a
  run holds it (`editable` in `useTour`).
- Finish review (`useFinish`): something open → `POST logs/review` once (≤150 s); findings (`note: 'logs:…'`, no anchor) are shown and
  the next click sends (`end()`). Nothing open → neither. Then "Review finished" and it leaves: `window.close()`, or to a
  framing Polaris `{type:'polaris-review:finished'}` and `{type:'polaris-review:ended'}` (for one that knows only that).
- `sitting: 'building' | 'blocked'`: the pill says an agent is fixing, or that Polaris waits for a decision.
- Framed by a loopback parent (`location.ancestorOrigins[0]`, checked in `runtime/console/parent.ts`),
  `runtime/console.client.ts` (no token needed) posts `{type:'polaris-review:console', level, text, at}` for
  console.log/info/warn/error/debug, uncaught errors and unhandled rejections, and `{type:'polaris-review:drawer'}` on
  Ctrl+`. It posts to that exact origin, never `'*'`; any other parent gets nothing. Formatting is pure in `console/format.ts`.
- Log watcher: with a token (`runtime/token.ts`) the forwarder also taps warn/error (`console/tap.ts`, held until the
  overlay drains it); `overlay/logs.ts` batches those plus one `load` row per page, and `[slow-request]` warns
  (`overlay/slow.ts`, >2 s), to `POST logs` (3 s / 50 rows / pagehide keepalive). Never blocks, recurses or throws.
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
        ├── api.ts, sitting.ts # Polaris calls; pure state → pill text, end outcome
        ├── stops.ts, places.ts    # pure: a stop's words; a change's files → pages and elements
        ├── useTour.ts             # what the card shows: useWalk, useMine, usePlace(goTo, bring, useFresh), useFinish; useKeys, useRoom
        ├── anchor.ts, source.ts   # build/re-find an element anchor; traced source file:line (or content file), chain, contained components
        ├── look.ts                # opening tag, box, gaps, non-default styles, spaced text — what the agent reads
        ├── useThreads/useAnchors/usePicker/useRecorder/useCardActions/useReview.ts
        └── *.vue              # ReviewRoot → PinLayer, Ring, PickLayer(PickBox, Composer→NoteBox→MicButton), ReviewPill, Ended,
                               #   TourCard → WalkCard(StopWords, PlaceNote, IterateBox, WalkFoot) | LastCard | MineCard(CardActions, CardEditor, MineFoot)
```

Pin states: `queued` → `fixed` (`done_in: fix:<sha>`, status resolved; outranks `moved`) →
`verified` (`done_in: verified:<sha>`). "Iterate" returns a pin to `queued`. No pins during the walk.
Tests: `playground/test/unit/review-anchor.test.ts`, `review-send.test.ts`, `review-logs.test.ts`,
`review-overlay.test.ts` (the whole overlay over a fake Polaris), `review-places.test.ts`.
