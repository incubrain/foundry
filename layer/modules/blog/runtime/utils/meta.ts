import type { BlogCopy, BlogPostSummary } from '../types'

type Tagged = Pick<BlogPostSummary, 'tags'>

const labelled = (post: Tagged, labels?: Record<string, string>) =>
  labels ? post.tags?.find(tag => Object.hasOwn(labels, tag)) : undefined

/** A post's type: its first tag that the site's `types` map labels. */
export const postType = (post: Tagged, copy: BlogCopy) => labelled(post, copy.types)

/** `[type label, pillar label]`, each only when the post has a labelled tag. */
export function postLabels(post: Tagged, copy: BlogCopy): string[] {
  const type = postType(post, copy)
  const pillar = labelled(post, copy.pillars)
  return [type && copy.types?.[type], pillar && copy.pillars?.[pillar]].filter((label): label is string => !!label)
}

export const readTimeLabel = (minutes?: number) => (minutes ? `${minutes} min read` : undefined)

/** Long date in UTC (as Nuxt UI's blog card does), so server and client agree. */
export function longDate(iso: string, locale = 'en') {
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso))
  }
  catch {
    return iso
  }
}

/**
 * "Type · Pillar · date · N min read" for a list card, or undefined when there is
 * nothing beyond the date — the card then shows its date exactly as before.
 */
export function cardMeta(post: BlogPostSummary, copy: BlogCopy, opts: { readTime?: boolean, locale?: string } = {}) {
  const labels = postLabels(post, copy)
  const time = opts.readTime ? readTimeLabel(post.readTime) : undefined
  if (!labels.length && !time) return undefined
  return [...labels, longDate(post.publishAt, opts.locale), time].filter(Boolean).join(' · ')
}
