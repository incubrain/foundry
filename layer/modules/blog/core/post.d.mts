import type { z } from 'zod'

export type PostState = 'draft' | 'scheduled' | 'live'

/** The fields liveness depends on (a Nuxt Content row satisfies this). */
export interface PostLiveness {
  publishAt?: unknown
  draft?: unknown
}

export interface PostInput {
  slug?: string
  title: string
  /** Markdown. */
  body: string
  description?: string | null
  publishAt?: string | null
  author?: string | null
  tags?: string[] | null
  baseVersion?: number | null
}

export interface ValidInput extends PostInput {
  slug: string
}

export interface InputIssue {
  path: string
  message: string
}

export type ValidatedInput
  = | { ok: true, value: ValidInput }
    | { ok: false, issues: InputIssue[], message: string }

export function isSlug(slug: unknown): slug is string
export function parsePublishAt(value: unknown): Date | null
export function postState(fm: PostLiveness | null | undefined, now?: Date | number | string): PostState
export function isLive(fm: PostLiveness | null | undefined, now?: Date | number | string): boolean
export function slugify(title: string): string
export function readMinutes(text: string, wordsPerMinute?: number): number
export function postInputSchema(): z.ZodObject<z.ZodRawShape>
export function validatePostInput(input: unknown): ValidatedInput
