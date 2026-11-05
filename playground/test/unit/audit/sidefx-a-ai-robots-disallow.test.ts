// @vitest-environment node
import { describe, it, expect } from 'vitest'
import aiRobotsModule from '@incubrain/foundry/modules/ai-robots'

interface RobotsGroupLike {
  userAgent: string[]
  allow?: string[]
  disallow?: string[]
}

async function runAiRobots(robots: Record<string, unknown>, aiRobots: Record<string, unknown> = {}) {
  const nuxt = {
    _version: '4.5.2',
    callHook: async () => {},
    options: { robots, aiRobots },
  } as unknown as { options: { robots: { groups: RobotsGroupLike[] } } }
  await aiRobotsModule(undefined, nuxt as never)
  return nuxt.options.robots.groups
}

describe('sidefx-a: AI robots groups vs the consumer site-wide robots.disallow', () => {
  // Control: the layer appends its AI groups and keeps the consumer's own groups.
  it('appends the AI groups after the consumer groups', async () => {
    const consumerGroup = { userAgent: ['*'], disallow: ['/admin/'] }
    const groups = await runAiRobots({ disallow: [], groups: [consumerGroup] })

    expect(groups[0]).toEqual(consumerGroup)
    expect(groups.length).toBeGreaterThan(1)
  })

  // audit: AI user-agent groups ignore the consumer's site-wide robots.disallow (doc says "additive") — remove .fails when fixed
  it.fails('carries the consumer site-wide robots.disallow into the answer-engine group', async () => {
    const groups = await runAiRobots({ disallow: ['/drafts/'], groups: [] })
    const answerEngines = groups.find(g => g.userAgent.includes('OAI-SearchBot'))

    expect(answerEngines?.disallow).toContain('/drafts/')
  })

  // audit: AI user-agent groups ignore the consumer's site-wide robots.disallow (training side) — remove .fails when fixed
  it.fails('carries the consumer site-wide robots.disallow into the training-crawler group', async () => {
    const groups = await runAiRobots({ disallow: ['/drafts/'], groups: [] }, { training: 'allow' })
    const training = groups.find(g => g.userAgent.includes('GPTBot'))

    expect(training?.disallow).toContain('/drafts/')
  })
})
