import { beforeEach, describe, expect, it } from 'vitest'
import { LAST_TILE } from '../data/board'
import { useGameStore } from './gameStore'

const store = () => useGameStore.getState()

describe('gameStore', () => {
  beforeEach(() => store().resetGame())

  it('starts a game with the requested number of teams', () => {
    store().startGame(3)
    expect(store().phase).toBe('playing')
    expect(store().teams).toHaveLength(3)
    expect(store().teams.every((team) => team.position === 0 && team.score === 0)).toBe(true)
  })

  it('moves only the current team', () => {
    store().startGame(2)
    expect(store().moveCurrentTeam(4)).toBe(4)
    expect(store().teams.map((team) => team.position)).toEqual([4, 0])
  })

  it('clamps at the finish and ends the game', () => {
    store().startGame(2)
    store().moveCurrentTeam(LAST_TILE + 10)
    expect(store().teams[0].position).toBe(LAST_TILE)
    expect(store().phase).toBe('finished')
  })

  it('cycles turns between teams', () => {
    store().startGame(2)
    store().nextTurn()
    expect(store().currentTeamIndex).toBe(1)
    store().nextTurn()
    expect(store().currentTeamIndex).toBe(0)
  })

  it('adds score to a team', () => {
    store().startGame(2)
    store().addScore('team-2', 3)
    expect(store().teams.map((team) => team.score)).toEqual([0, 3])
  })
})
