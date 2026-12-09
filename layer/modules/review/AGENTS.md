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
- One visible-only poll (`useThreads`) refreshes this route's threads and the site's `state`.

## File Map

```
layer/modules/review/
├── index.ts, origin.ts        # module setup; pure loopback-origin check
└── runtime/
    ├── gate.client.ts         # token check → lazy overlay
    └── overlay/
        ├── api.ts, sitting.ts # Polaris calls; pure state → pill text, canEnd, end outcome
        ├── anchor.ts, source.ts   # build/re-find an element anchor; traced source file:line
        ├── useThreads/useAnchors/usePicker/useRecorder/useEnd/useReview.ts
        └── *.vue              # ReviewRoot → PinLayer/ThreadCard/VerifyBar, Composer, ReviewPill/EndReview
```

Pin states: `queued` → `fixed` (`done_in: fix:<sha>`, status resolved; outranks `moved`) →
`verified` (`done_in: verified:<sha>`). "Reopen" returns a pin to `queued`.
Tests: `playground/test/unit/review-anchor.test.ts`, `review-send.test.ts`.
