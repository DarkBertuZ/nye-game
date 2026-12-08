import { describe, expect, it } from 'vitest'
import {
    dealOrder,
    defaultTeamCount,
    distributePlayers,
    drawTimeline,
    MAX_TEAMS,
    maxTeamCount,
    rotateToStarter,
} from './setup'

const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`)

describe('distributePlayers', () => {
  it.each([
    [2, 2],
    [7, 3],
    [10, 4],
    [13, 6],
    [6, 6],
  ])('splits %i players over %i teams as equally as possible', (players, teams) => {
    const result = distributePlayers(names(players), teams)
    const sizes = result.map((team) => team.length)
    expect(result).toHaveLength(teams)
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(players)
    expect(result.flat().sort()).toEqual(names(players).sort())
  })

  it('is deterministic for a given rng and does not change the input', () => {
    const input = names(5)
    const rng = () => 0
    expect(distributePlayers(input, 2, rng)).toEqual(distributePlayers(input, 2, rng))
    expect(input).toEqual(names(5))
  })

  it('shuffles with the injected rng', () => {
    expect(distributePlayers(names(4), 2, () => 0)).toEqual([
      ['P2', 'P4'],
      ['P3', 'P1'],
    ])
    expect(distributePlayers(names(4), 2, () => 0.99)).toEqual([
      ['P1', 'P3'],
      ['P2', 'P4'],
    ])
  })
})

describe('team counts', () => {
  it('defaults to about two players per team within the limits', () => {
    expect(defaultTeamCount(2)).toBe(2)
    expect(defaultTeamCount(3)).toBe(2)
    expect(defaultTeamCount(7)).toBe(3)
    expect(defaultTeamCount(40)).toBe(MAX_TEAMS)
  })

  it('never offers more teams than players or presets', () => {
    expect(maxTeamCount(2)).toBe(2)
    expect(maxTeamCount(4)).toBe(4)
    expect(maxTeamCount(40)).toBe(MAX_TEAMS)
  })
})

describe('rotateToStarter', () => {
  it('puts the starter first and keeps the order', () => {
    expect(rotateToStarter(['a', 'b', 'c', 'd'], 2)).toEqual(['c', 'd', 'a', 'b'])
    expect(rotateToStarter(['a', 'b', 'c'], 0)).toEqual(['a', 'b', 'c'])
  })
})

describe('dealOrder', () => {
  it('reveals every player exactly once with their team', () => {
    const groups = [['Anna', 'Bas'], ['Cor'], ['Dirk', 'Eva']]
    const order = dealOrder(groups, () => 0.5)
    expect(order).toHaveLength(5)
    for (const { player, team } of order) expect(groups[team]).toContain(player)
    expect(order.map(({ player }) => player).sort()).toEqual(groups.flat().sort())
  })
})

describe('drawTimeline', () => {
  const order = [
    { player: 'Anna', team: 2 },
    { player: 'Bas', team: 0 },
  ]
  const frames = drawTimeline(order, 3, { hopMs: 50, settleMs: 400 })

  it('runs forward in time and ends with everyone placed and no spotlight', () => {
    for (let i = 1; i < frames.length; i++) {
      expect(frames[i].at).toBeGreaterThanOrEqual(frames[i - 1].at)
    }
    expect(frames.at(-1)).toMatchObject({ dealt: 2, highlight: null })
  })

  it('stops the spotlight on the team before placing the player', () => {
    const placeAnna = frames.findIndex((frame) => frame.dealt === 1)
    expect(frames[placeAnna - 1]).toMatchObject({ dealt: 0, highlight: 2 })
    expect(frames[placeAnna].highlight).toBe(2)
    const placeBas = frames.findIndex((frame) => frame.dealt === 2)
    expect(frames[placeBas - 1]).toMatchObject({ dealt: 1, highlight: 0 })
  })

  it('hops over every team at least once per player', () => {
    const annaHops = frames.filter((frame) => frame.dealt === 0).map((frame) => frame.highlight)
    expect(new Set(annaHops)).toEqual(new Set([0, 1, 2]))
  })
})
