import { describe, expect, it, vi } from 'vitest'
import { challengePool, getChallenge } from './challenges'
import { testQuestions } from './testData'

// Overrides the shared setup mock: exercise dummy content even when the game config is in live mode.
vi.mock('../config/game.config', async (importOriginal) => {
  const { gameConfig } = await importOriginal<typeof import('../config/game.config')>()
  return { gameConfig: { ...gameConfig, testMode: true } }
})

describe('test mode', () => {
  it('enables test mode for dummy content', async () => {
    const { gameConfig } = await import('../config/game.config')
    expect(gameConfig.testMode).toBe(true)
  })

  it('serves only dummy trivia, logos and songs', () => {
    const practice = testQuestions.filter((question) => question.category === 'geography')
    expect(challengePool('trivia-geography')).toEqual(practice)
    for (const question of practice) {
      expect(getChallenge(question.id)).toEqual({ kind: 'trivia', question })
    }
    expect(challengePool('trivia-sport').length).toBeGreaterThan(0)
    expect(challengePool('trivia-sport').every((q) => q.id.startsWith('trivia:test-'))).toBe(true)
    expect(challengePool('logo').every((l) => l.id.startsWith('logo:test-'))).toBe(true)
    expect(challengePool('music').every((c) => c.id.startsWith('music:test-'))).toBe(true)
    expect(getChallenge('logo:test-1')?.kind).toBe('logo')
    expect(getChallenge('music:test-1:begin')?.kind).toBe('music')
  })
})
