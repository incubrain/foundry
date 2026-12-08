/**
 * Referrer taxonomy (product-validator-j9u.1) — the inbound twin of
 * `ai-agents.ts`. That file classifies *who fetched* (User-Agent); this one
 * classifies *where a visitor came from* (Referer host, or `utm_source` when an
 * AI browser strips the Referer). Shared by the `page_request` capture
 * (server) and the `booking_click` source (client), so one host list drives
 * both.
 *
 * Classes:
 * - `ai-assistant` — an answer engine sent the visit (ChatGPT, Perplexity,
 *   Claude, Gemini, Copilot, …). The playbook's "AI referral visits" KPI.
 * - `search` — a classic search engine.
 * - `social` — a social network or community.
 * - `other` — any other external site; `source` is its host.
 *
 * Same-site referrers are not referrals and classify as undefined.
 * Known limit: some AI browsers strip the Referer, so `ai-assistant` is a
 * floor, not a census.
 */

export type ReferralClass = 'ai-assistant' | 'search' | 'social' | 'other'

export interface Referral {
  class: ReferralClass
  /** Short vendor name (`chatgpt`, `google`, `reddit`) or, for `other`, the host. */
  source: string
}

/**
 * Host → source per class. A rule matches the host itself or any subdomain of
 * it. Order matters only across classes: AI assistants are checked first, so
 * `gemini.google.com` is not swallowed by `google.`.
 */
export const AI_ASSISTANT_REFERRERS: ReadonlyArray<readonly [host: string, source: string]> = [
  ['chatgpt.com', 'chatgpt'],
  ['chat.openai.com', 'chatgpt'],
  ['perplexity.ai', 'perplexity'],
  ['claude.ai', 'claude'],
  ['gemini.google.com', 'gemini'],
  ['bard.google.com', 'gemini'],
  ['copilot.microsoft.com', 'copilot'],
  ['copilot.cloud.microsoft', 'copilot'],
  ['meta.ai', 'meta-ai'],
  ['chat.deepseek.com', 'deepseek'],
  ['grok.com', 'grok'],
  ['chat.mistral.ai', 'mistral'],
  ['you.com', 'you'],
  ['phind.com', 'phind'],
]

/** Search engines whose host varies by country TLD are matched by label. */
const SEARCH_LABELS: ReadonlyArray<readonly [label: string, source: string]> = [
  ['google', 'google'],
  ['bing', 'bing'],
  ['yahoo', 'yahoo'],
  ['yandex', 'yandex'],
  ['baidu', 'baidu'],
  ['duckduckgo', 'duckduckgo'],
  ['ecosia', 'ecosia'],
  ['startpage', 'startpage'],
  ['naver', 'naver'],
  ['seznam', 'seznam'],
]

export const SEARCH_REFERRERS: ReadonlyArray<readonly [host: string, source: string]> = [
  ['search.brave.com', 'brave'],
  ['kagi.com', 'kagi'],
]

export const SOCIAL_REFERRERS: ReadonlyArray<readonly [host: string, source: string]> = [
  ['facebook.com', 'facebook'],
  ['fb.me', 'facebook'],
  ['instagram.com', 'instagram'],
  ['t.co', 'x'],
  ['x.com', 'x'],
  ['twitter.com', 'x'],
  ['linkedin.com', 'linkedin'],
  ['lnkd.in', 'linkedin'],
  ['reddit.com', 'reddit'],
  ['youtube.com', 'youtube'],
  ['youtu.be', 'youtube'],
  ['pinterest.com', 'pinterest'],
  ['tiktok.com', 'tiktok'],
  ['threads.net', 'threads'],
  ['bsky.app', 'bluesky'],
  ['news.ycombinator.com', 'hackernews'],
  ['whatsapp.com', 'whatsapp'],
  ['wa.me', 'whatsapp'],
]

const matchesHost = (host: string, rule: string) => host === rule || host.endsWith(`.${rule}`)

const lookup = (host: string, rules: ReadonlyArray<readonly [string, string]>) =>
  rules.find(([rule]) => matchesHost(host, rule))?.[1]

/** `www.google.co.in` → `google`: the label before the (possibly two-part) TLD. */
const searchLabel = (host: string) => {
  const labels = host.split('.')
  return SEARCH_LABELS.find(([label]) => labels.slice(0, -1).includes(label))?.[1]
}

const hostOf = (value?: string | null) => {
  if (!value) return undefined
  try {
    return new URL(value.includes('://') ? value : `https://${value}`).hostname.toLowerCase().replace(/^www\./, '')
  }
  catch {
    return undefined
  }
}

/** Classify one host. Pure; exported for the launch check and tests. */
export function classifyReferrerHost(host: string): Referral {
  const h = host.toLowerCase().replace(/^www\./, '')
  const ai = lookup(h, AI_ASSISTANT_REFERRERS)
  if (ai) return { class: 'ai-assistant', source: ai }
  const search = lookup(h, SEARCH_REFERRERS) ?? searchLabel(h)
  if (search) return { class: 'search', source: search }
  const social = lookup(h, SOCIAL_REFERRERS)
  if (social) return { class: 'social', source: social }
  return { class: 'other', source: h }
}

export interface ReferralInput {
  /** The Referer header / `document.referrer`. */
  referrer?: string | null
  /** `utm_source` of the landing URL — ChatGPT appends `utm_source=chatgpt.com`. */
  utmSource?: string | null
  /** This site's own host; a same-site referrer is navigation, not a referral. */
  selfHost?: string | null
}

/**
 * Classify a visit's origin. The Referer wins when it is external; an
 * answer-engine `utm_source` covers the AI browsers that strip it. Returns
 * undefined for direct and same-site traffic.
 */
export function classifyReferral({ referrer, utmSource, selfHost }: ReferralInput): Referral | undefined {
  const self = hostOf(selfHost)
  const host = hostOf(referrer)
  if (host && host !== self) return classifyReferrerHost(host)
  const utmHost = hostOf(utmSource)
  if (utmHost) {
    const fromUtm = lookup(utmHost, AI_ASSISTANT_REFERRERS)
    if (fromUtm) return { class: 'ai-assistant', source: fromUtm }
  }
  return undefined
}
