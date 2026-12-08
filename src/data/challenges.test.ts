import { describe, expect, it } from 'vitest'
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

  // Guards that the review step does not drop us below the target.
  it('has at least 200 usable logos', () => {
    expect(logos.length).toBeGreaterThanOrEqual(200)
  })
})

describe('getChallenge / challengePool', () => {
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
