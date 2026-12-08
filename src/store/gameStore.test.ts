import { beforeEach, describe, expect, it } from 'vitest'
import { gameConfig } from '../config/game.config'
import type { TileType } from '../config/types'
import { LAST_TILE } from '../data/board'
import { questions } from '../data/questions'
import { useGameStore } from './gameStore'

const store = () => useGameStore.getState()

// With rng() = 0 the first question of the category is picked.
const sportId = questions.find((q) => q.category === 'sport')!.id

const setupTeams = (count: number) => ({
  teams: Array.from({ length: count }, (_, i) => ({
    name: `Team ${i + 1}`,
    color: `#00000${i}`,
    players: [`Speler ${i + 1}a`, `Speler ${i + 1}b`],
  })),
})

// Die results: 1 + floor(rng * 6).
const ROLL = { 1: () => 0, 2: () => 0.2, 3: () => 0.34, 4: () => 0.5, 6: () => 0.99 }

// Overrides tiles of the generated board so a test knows where it lands.
function setTiles(tiles: Record<number, { type: TileType; target?: number }>) {
  useGameStore.setState({
    board: store().board.map((tile) =>
      tiles[tile.index] ? { index: tile.index, ...tiles[tile.index] } : tile,
    ),
  })
}

const setStep = (step: 'postTile' | 'positiveWheel' | 'negativeWheel' | 'question' | 'rolling') =>
  useGameStore.setState({ turn: { step } })

describe('gameStore', () => {
  beforeEach(() => {
    store().resetGame()
    store().setLanguage('nl')
  })

  describe('setup', () => {
    it('starts a game with the configured teams in turn order and a generated board', () => {
      store().startGame(setupTeams(3))
      expect(store().phase).toBe('playing')
      expect(store().teams).toHaveLength(3)
      expect(
        store().teams.every(
          (team) => team.position === 0 && team.money === gameConfig.economy.startMoney,
        ),
      ).toBe(true)
      expect(store().board).toHaveLength(gameConfig.board.tileCount)
      expect(store().currentTeamIndex).toBe(0)
      expect(store().turn).toEqual({ step: 'preRoll' })
      expect(store().usedQuestionIds).toEqual([])
    })

    it('gives teams their name, color, players and the new model fields', () => {
      store().startGame(setupTeams(2))
      expect(store().teams[0]).toMatchObject({
        id: 'team-1',
        name: 'Team 1',
        color: '#000000',
        players: ['Speler 1a', 'Speler 1b'],
        inventory: {},
        cosmetics: [],
        equipped: {},
      })
      expect(store().teams[1].name).toBe('Team 2')
    })

    it('keeps the language when the game is reset', () => {
      store().setLanguage('en')
      store().startGame(setupTeams(2))
      store().resetGame()
      expect(store().language).toBe('en')
      expect(store().phase).toBe('setup')
      expect(store().board).toEqual([])
    })
  })

  describe('turn flow', () => {
    beforeEach(() => store().startGame(setupTeams(2)))

    it('rolls only in preRoll', () => {
      store().roll(ROLL[4])
      expect(store().turn).toEqual({ step: 'rolling', roll: 4 })
      store().roll(ROLL[1])
      expect(store().turn.roll).toBe(4)
    })

    it('ignores finishRoll outside the rolling step', () => {
      store().finishRoll()
      expect(store().teams[0].position).toBe(0)
      expect(store().turn).toEqual({ step: 'preRoll' })
    })

    it('plays a full turn: roll, question, correct answer, wheel, end turn', () => {
      setTiles({ 3: { type: 'trivia-sport' } })
      store().roll(ROLL[3])
      store().finishRoll(() => 0)
      expect(store().teams[0].position).toBe(3)
      expect(store().turn).toEqual({ step: 'question', roll: 3, questionId: sportId })
      expect(store().usedQuestionIds).toEqual([sportId])

      store().answer(true)
      expect(store().turn.step).toBe('positiveWheel')

      store().applyWheelSegment('move+2')
      expect(store().teams[0].position).toBe(5)
      expect(store().turn).toMatchObject({ step: 'postTile', segmentId: 'move+2' })
      expect(store().phase).toBe('playing')

      store().endTurn()
      expect(store().currentTeamIndex).toBe(1)
      expect(store().turn).toEqual({ step: 'preRoll' })
    })

    it('does not repeat questions', () => {
      setTiles({ 1: { type: 'music' }, 2: { type: 'logo' } })
      store().roll(ROLL[1])
      store().finishRoll(() => 0)
      const first = store().turn.questionId
      useGameStore.setState({ turn: { step: 'rolling', roll: 1 } })
      store().finishRoll(() => 0)
      expect(store().turn.questionId).not.toBe(first)
      expect(store().usedQuestionIds).toHaveLength(2)
    })

    it('asks a logo on a logo tile and routes the answer to the right wheel', () => {
      setTiles({ 2: { type: 'logo' } })
      store().roll(ROLL[2])
      store().finishRoll()
      expect(store().turn.questionId).toMatch(/^logo:/)
      store().answer(false)
      expect(store().turn.step).toBe('negativeWheel')
    })

    it('sends a wrong answer to the negative wheel, where bankrupt empties the wallet', () => {
      setTiles({ 2: { type: 'trivia-world' } })
      store().roll(ROLL[2])
      store().finishRoll()
      store().answer(false)
      expect(store().turn.step).toBe('negativeWheel')
      store().applyWheelSegment('bankrupt')
      expect(store().teams[0].money).toBe(0)
      expect(store().turn.step).toBe('postTile')
    })

    it('ignores answers and wheel results at the wrong moment', () => {
      store().answer(true)
      store().applyWheelSegment('move+1')
      expect(store().turn).toEqual({ step: 'preRoll' })
      setStep('positiveWheel')
      store().applyWheelSegment('steal-player')
      store().applyWheelSegment('does-not-exist')
      store().applyWheelSegment('money-1000') // negative wheel only
      expect(store().turn.step).toBe('positiveWheel')
    })

    it('only ends the turn from postTile', () => {
      store().endTurn()
      expect(store().currentTeamIndex).toBe(0)
      setStep('question')
      store().endTurn()
      expect(store().currentTeamIndex).toBe(0)
    })

    it('moves a team up a ladder and down a snake without triggering the target', () => {
      setTiles({ 3: { type: 'ladder', target: 12 }, 13: { type: 'snake', target: 5 } })
      store().roll(ROLL[3])
      store().finishRoll()
      expect(store().teams[0].position).toBe(12)
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.ladder' })

      store().endTurn()
      useGameStore.setState({
        teams: store().teams.map((team, i) => (i === 1 ? { ...team, position: 12 } : team)),
      })
      store().roll(ROLL[1])
      store().finishRoll()
      expect(store().teams[1].position).toBe(5)
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.snake' })
    })

    it('pays out on a money tile', () => {
      setTiles({ 2: { type: 'money' } })
      store().roll(ROLL[2])
      store().finishRoll()
      expect(store().teams[0].money).toBe(
        gameConfig.economy.startMoney + gameConfig.economy.moneyTileReward,
      )
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.money' })
    })

    it('finishes the game on the last tile and clamps the roll', () => {
      useGameStore.setState({
        teams: store().teams.map((team, i) =>
          i === 0 ? { ...team, position: LAST_TILE - 2 } : team,
        ),
      })
      store().roll(ROLL[6])
      store().finishRoll()
      expect(store().teams[0].position).toBe(LAST_TILE)
      expect(store().phase).toBe('finished')
    })

    it('finishes the game when a wheel moves a team to the last tile', () => {
      useGameStore.setState({
        teams: store().teams.map((team, i) =>
          i === 0 ? { ...team, position: LAST_TILE - 1 } : team,
        ),
      })
      setStep('positiveWheel')
      store().applyWheelSegment('move+10')
      expect(store().teams[0].position).toBe(LAST_TILE)
      expect(store().phase).toBe('finished')
    })

    it('can be played from start to finish', () => {
      // Deterministic pseudo-random sequence (golden ratio).
      let n = 0
      const rng = () => (n++ * 0.6180339887) % 1
      for (let i = 0; i < 5000 && store().phase === 'playing'; i++) {
        store().roll(rng)
        store().finishRoll(rng)
        if (store().turn.step === 'question') store().answer(true)
        if (store().turn.step === 'positiveWheel') store().applyWheelSegment('move+1')
        store().endTurn()
      }
      expect(store().phase).toBe('finished')
      expect(store().teams.some((team) => team.position === LAST_TILE)).toBe(true)
    })

    it('does not trigger the tile after a wheel move', () => {
      setTiles({ 3: { type: 'money' } })
      setStep('positiveWheel')
      store().applyWheelSegment('move+3')
      expect(store().teams[0].position).toBe(3)
      expect(store().teams[0].money).toBe(gameConfig.economy.startMoney)
    })
  })

  describe('money', () => {
    it('adds money to a team but never goes below zero', () => {
      store().startGame(setupTeams(2))
      const start = gameConfig.economy.startMoney
      store().addMoney('team-2', 1000)
      expect(store().teams.map((team) => team.money)).toEqual([start, start + 1000])
      store().addMoney('team-2', -100000)
      expect(store().teams[1].money).toBe(0)
    })
  })

  describe('persistence', () => {
    it('falls back from rolling to preRoll on rehydrate and keeps other steps', async () => {
      store().startGame(setupTeams(2))
      useGameStore.setState({ turn: { step: 'rolling', roll: 5 } })
      await useGameStore.persist.rehydrate()
      expect(store().turn).toEqual({ step: 'preRoll' })

      useGameStore.setState({ turn: { step: 'positiveWheel', roll: 5 } })
      await useGameStore.persist.rehydrate()
      expect(store().turn).toEqual({ step: 'positiveWheel', roll: 5 })
      expect(store().board).toHaveLength(gameConfig.board.tileCount)
    })
  })
})
