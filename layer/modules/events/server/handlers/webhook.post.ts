import { z } from 'zod'
import { appendSignal } from '../utils/signal-buffer'
import { readCappedBody } from '../utils/body-cap'
import { describeVisitor } from '../utils/visitor-class'
import { ensureRequestId, zodIssueCodes } from '../utils/page-request'

// Per-value cap, the largest free-text limit the module already uses (the
// stack-trace cap). Over it the value is cut, not refused: a 400 would lose the
// lead a long message came with, and the row's size is what matters here.
const MAX_FIELD_CHARS = 1000
// A form's field names are identifiers and there are a handful of them, so
// unlike a value these are refused when over: a row can't hold more than
// 32 x (64 + 1000) chars ≈ 34 KB, against ~350 B for a normal one.
const MAX_FIELD_KEY_CHARS = 64
const MAX_FIELDS = 32

// Strict schema matching FieldDef types from useFormCapture
const captureSchema = z.object({
  formData: z.record(z.string().max(MAX_FIELD_KEY_CHARS), z.union([
    z.string().transform(value => value.slice(0, MAX_FIELD_CHARS)),
    z.number(),
    z.boolean(),
  ])).refine(fields => Object.keys(fields).length <= MAX_FIELDS, { message: `At most ${MAX_FIELDS} fields` }),
  antiSpam: z.object({
    honeypot: z.string().optional(),
    timeOnForm: z.number().optional(),
    jsToken: z.string().optional(),
  }).optional(),
})

// Minimum time (ms) a real human takes to fill the form
const MIN_FORM_TIME_MS = 2000

export default defineEventHandler(async (event) => {
  // Over-cap bodies are a 413 (thrown, not caught below); the read is bounded
  // before `readBody` sees it.
  await readCappedBody(event)

  // A missing, malformed or non-object body falls through to schema validation
  // below (→ 400) instead of a destructuring TypeError (→ 500).
  const body = await readBody(event).catch(() => undefined)
  const { formData, antiSpam } = (body && typeof body === 'object' ? body : {}) as { formData?: unknown, antiSpam?: { honeypot?: unknown, timeOnForm?: unknown } }

  // === MINIMAL ANTI-SPAM CHECK ===
  // Honeypot filled in, or submitted faster than a human could type => bot.
  const isHoneypot = typeof antiSpam?.honeypot === 'string' && antiSpam.honeypot.trim() !== ''
  const isTooFast = typeof antiSpam?.timeOnForm === 'number' && antiSpam.timeOnForm < MIN_FORM_TIME_MS

  if (isHoneypot || isTooFast) {
    // Pretend success so bots don't learn they were caught
    return {
      success: true,
      message: 'Thanks! Check your email.',
    }
  }

  // === PAYLOAD VALIDATION ===

  const parsed = captureSchema.safeParse({ formData })

  if (!parsed.success) {
    // Thrown errors are picked up by the Nitro error hook, which writes the one
    // `ingest_rejected` row from `data.issues` (path:code only, never field
    // values) — don't append one here too.
    throw createError({
      statusCode: 400,
      statusMessage: `Form capture validation failed: ${parsed.error.issues.map((e: { message: string }) => e.message).join(', ')}`,
      data: { issues: zodIssueCodes(parsed.error.issues) },
    })
  }

  // === SIGNAL BUFFER (what Polaris pulls) ===

  await appendSignal({
    kind: 'event',
    name: 'form_submitted',
    visitor: describeVisitor(getHeader(event, 'user-agent')),
    data: { formData: parsed.data.formData, requestId: ensureRequestId(event) },
  }, event)

  return {
    success: true,
    message: 'Thanks! Check your email.',
  }
})
