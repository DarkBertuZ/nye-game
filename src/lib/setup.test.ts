import { describe, expect, it } from 'vitest'
import {
  dealOrder,
  defaultTeamCount,
  distributePlayers,
  MAX_TEAMS,
  maxTeamCount,
  playerTimeline,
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

describe('playerTimeline', () => {
  const hops = playerTimeline(2, 3, { hopMs: 50, rounds: 3 })

  it('makes the full rounds and then lands on the team', () => {
    expect(hops).toHaveLength(3 * 3 + 2 + 1)
    expect(hops[0].highlight).toBe(0)
    expect(hops.at(-1)?.highlight).toBe(2)
  })

  it('runs forward in time and slows down', () => {
    const gaps = hops.slice(1).map((hop, i) => hop.at - hops[i].at)
    expect(hops[0].at).toBe(0)
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThanOrEqual(gaps[i - 1])
  })
})
