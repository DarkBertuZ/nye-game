import { describe, expect, it } from 'vitest'
import { pickQuestion } from '../lib/turn'
import { challengePool, getChallenge } from './challenges'
import { excludedLogos } from './logo-excluded'
import { allLogos, logos } from './logos'
import { musicClips } from './music'
import { questions } from './questions'

describe('logo data', () => {
  it('has unique slugs and ids', () => {
    expect(new Set(allLogos.map((logo) => logo.slug)).size).toBe(allLogos.length)
    expect(logos.every((logo) => logo.id === `logo:${logo.slug}`)).toBe(true)
  })

  it('only excludes slugs that exist', () => {
    const slugs = new Set(allLogos.map((logo) => logo.slug))
    expect(excludedLogos.filter((slug) => !slugs.has(slug))).toEqual([])
  })

  it('does not draw logos that spell out their answers', () => {
    const ids = challengePool('logo').map((logo) => logo.id)
    expect(ids).not.toContain('logo:kfc')
    expect(ids).not.toContain('logo:ikea')
    expect(ids).not.toContain('logo:samsung')
  })

  it('can still resolve an excluded logo in a saved turn', () => {
    expect(getChallenge('logo:kfc')).toEqual({
      kind: 'logo',
      logo: allLogos.find((logo) => logo.slug === 'kfc'),
    })
  })

  // Guards that the review step does not drop us below the target.
  it('has at least 150 usable logos', () => {
    expect(logos.length).toBeGreaterThanOrEqual(150)
  })
})

describe('getChallenge / challengePool', () => {
  it('draws only image questions without repeats and keeps world text-only', () => {
    const pool = challengePool('trivia-geography')
    expect(pool).toHaveLength(150)
    let used: string[] = []
    for (const _question of pool) {
      const { question, usedIds } = pickQuestion(pool, used, () => 0)
      expect(used).not.toContain(question.id)
      expect(getChallenge(question.id)).toMatchObject({
        kind: 'trivia',
        question: { category: 'geography', image: expect.anything() },
      })
      used = usedIds
    }
    expect(challengePool('trivia-world')).toEqual(
      questions.filter((question) => question.category === 'world'),
    )
  })

  it('resolves ids by prefix', () => {
    expect(getChallenge(logos[0].id)).toEqual({ kind: 'logo', logo: logos[0] })
    expect(getChallenge(questions[0].id)).toEqual({ kind: 'trivia', question: questions[0] })
    expect(getChallenge('logo:nope')).toBeUndefined()
    expect(getChallenge(undefined)).toBeUndefined()
  })

  it('draws logo tiles from the logo pool and trivia tiles from their category', () => {
    expect(challengePool('logo')).toBe(logos)
    expect(challengePool('trivia-food').every((q) => q.id.startsWith('trivia:'))).toBe(true)
  })

  it('draws music tiles from the music pool, or trivia when there is none', () => {
    const music = challengePool('music').every((item) => item.id.startsWith('music:'))
    const trivia = challengePool('music').every((item) => item.id.startsWith('trivia:'))
    expect(musicClips.length > 0 ? music : trivia).toBe(true)
    expect(getChallenge('music:nope:begin')).toBeUndefined()
  })
})
