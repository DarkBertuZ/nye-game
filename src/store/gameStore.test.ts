import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { gameConfig } from '../config/game.config'
import type { TileType } from '../config/types'
import { duelQuestions } from '../data/duel'
import { PAWN_IDS } from '../data/pawns'
import { questions } from '../data/questions'
import { useGameStore } from './gameStore'

const store = () => useGameStore.getState()
const LAST_TILE = gameConfig.board.tileCount - 1

// Keeps the configured ribbons out of the way of tests that are not about them.
gameConfig.board.ribbonAfterTiles = []

// With rng() = 0 the first question of the category is picked.
const sportId = questions.find((q) => q.category === 'sport')!.id

const setupTeams = (count: number) => ({
  teams: Array.from({ length: count }, (_, i) => ({
    name: `Team ${i + 1}`,
    color: `#00000${i}`,
    pawn: PAWN_IDS[i],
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

// Plays out the board animations: every move (and the jump after it) completes.
const settle = (rng?: () => number) => {
  for (let i = 0; i < 5 && store().turn.step === 'moving'; i++) store().completeMove(rng)
}

// Plays the running duel with one phone per team, up to and including the last wheel. Everybody
// wins unless a `winner` is given; the default prize only affects a later roll.
function playDuel(segmentId = 'verdubbelinda', winner?: string) {
  store().advanceDuel() // announcement -> join
  const { teamIds, question } = store().duel!
  for (const teamId of teamIds) store().joinDuelTeam(`test-${teamId}`, teamId)
  const closestValidGuess = Math.min(Math.round(question.answer), 1_000_000_000)
  for (const teamId of teamIds) {
    store().submitDuelAnswer(`test-${teamId}`, teamId, teamId === winner ? closestValidGuess : 0)
  }
  // answers -> reveal -> winner -> wheel intro -> wheel spin
  for (let i = 0; i < 4; i++) store().advanceDuel()
  for (let i = store().duel!.winnerTeamIds.length; i > 0; i--) {
    store().spinDuelWheel(segmentId)
    store().continueDuel()
  }
}

describe('gameStore', () => {
  beforeEach(() => {
    store().resetGame()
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
      expect(store().usedDuelQuestionIds).toEqual([])
    })

    it('gives teams their name, color, players and the new model fields', () => {
      store().startGame(setupTeams(2))
      expect(store().teams[0]).toMatchObject({
        id: 'team-1',
        name: 'Team 1',
        color: '#000000',
        pawn: 'oliebol',
        players: ['Speler 1a', 'Speler 1b'],
        inventory: {},
        cosmetics: [],
        equipped: {},
      })
      expect(store().teams[1].name).toBe('Team 2')
    })

    it('resets to the setup phase', () => {
      store().startGame(setupTeams(2))
      store().resetGame()
      expect(store().phase).toBe('setup')
      expect(store().board).toEqual([])
    })
  })

  describe('chance cards', () => {
    beforeEach(() => store().startGame(setupTeams(2)))

    function playCard(chanceCardId: string) {
      useGameStore.setState({ turn: { step: 'chance', chanceCardId } })
      store().revealChanceCard()
      store().dismissChanceCard()
    }

    function roll(value: keyof typeof ROLL) {
      store().roll(ROLL[value])
      store().finishRoll()
    }

    it('returns to start and adds two rolls on exactly the next three turns of that team', () => {
      store().scatterTeams([17, 40])
      useGameStore.setState({
        board: store().board.map((tile) => ({ ...tile, type: 'money' })),
      })
      playCard('start-double-roll')
      expect(store().teams[0]).toMatchObject({ position: 0, money: gameConfig.economy.startMoney })
      for (const position of [0, 10, 20]) {
        store().endTurn()
        roll(1)
        expect(store().turn.step).toBe('moving')
        settle()
        store().endTurn()
        roll(4)
        expect(store().turn).toMatchObject({ step: 'preRoll', firstRoll: 4 })
        expect(store().teams[0].position).toBe(position)
        roll(6)
        settle()
        expect(store().teams[0].position).toBe(position + 10)
      }
      const { startMoney, moneyTileReward } = gameConfig.economy
      expect(store().teams[0].money).toBe(startMoney + 3 * moneyTileReward)
      store().endTurn()
      setStep('postTile')
      store().endTurn()
      roll(4)
      expect(store().turn.move?.path.at(-1)).toBe(34)
    })

    it('keeps the first roll if a refresh interrupts the second roll', async () => {
      playCard('start-double-roll')
      store().endTurn()
      setStep('postTile')
      store().endTurn()
      roll(3)
      store().roll(ROLL[1])
      await useGameStore.persist.rehydrate()
      expect(store().turn).toMatchObject({ step: 'preRoll', firstRoll: 3 })
      roll(4)
      expect(store().turn.move?.path.at(-1)).toBe(7)
    })

    it('moves backward once, stops at start, and resumes normal forward movement', () => {
      store().scatterTeams([3, 20])
      setTiles({ 21: { type: 'start' } })
      playCard('backward')
      store().endTurn()
      roll(1)
      settle()
      expect(store().teams[1].position).toBe(21)
      store().endTurn()
      roll(6)
      expect(store().turn.move?.path).toEqual([3, 2, 1, 0])
      settle()
      store().endTurn()
      setStep('postTile')
      store().endTurn()
      roll(2)
      expect(store().turn.move?.path).toEqual([0, 1, 2])
    })

    it('saves the guaranteed ladder for the next roll of the team that drew it', () => {
      store().scatterTeams([10, 10])
      useGameStore.setState({ board: store().board.map(({ index }) => ({ index, type: 'start' })) })
      setTiles({ 15: { type: 'ladder', target: 25 } })
      playCard('guaranteed-ladder')
      store().endTurn()
      roll(1)
      expect(store().turn.move?.path.at(-1)).toBe(11)
      setStep('postTile')
      store().endTurn()
      roll(1)
      expect(store().turn.move?.path.at(-1)).toBe(15)
    })

    it('reaches the guaranteed ladder with the second of two rolls, or backwards', () => {
      useGameStore.setState({ board: store().board.map(({ index }) => ({ index, type: 'start' })) })
      setTiles({ 5: { type: 'ladder', target: 25 }, 15: { type: 'ladder', target: 35 } })
      const prepare = (patch: object) =>
        useGameStore.setState({
          teams: store().teams.map((team) => ({
            ...team,
            position: 10,
            guaranteedLadder: true,
            ...patch,
          })),
          turn: { step: 'preRoll' },
        })
      prepare({ doubleRollTurns: 1 })
      roll(2)
      expect(store().turn.firstRoll).toBe(2)
      roll(1)
      expect(store().turn.move?.path.at(-1)).toBe(15)

      prepare({ backwardNextTurn: true })
      roll(1)
      expect(store().turn.move?.path.at(-1)).toBe(5)
    })

    it('grants exactly one extra turn before passing to the next team', () => {
      playCard('extra-turn')
      store().endTurn()
      expect(store().turn.step).toBe('preRoll')
      expect(store().currentTeamIndex).toBe(0)
      setStep('postTile')
      store().endTurn()
      expect(store().currentTeamIndex).toBe(1)
    })

    it('walks to the first snake ahead and slides down it', () => {
      store().scatterTeams([10, 25])
      setTiles({
        6: { type: 'snake', target: 2 },
        8: { type: 'trivia-sport' },
        11: { type: 'ladder', target: 18 },
        13: { type: 'snake', target: 8 },
        16: { type: 'snake', target: 4 },
      })
      playCard('next-snake')
      expect(store().turn.move).toMatchObject({ path: [10, 11, 12, 13], style: 'walk' })
      store().completeMove()
      expect(store().turn.move).toMatchObject({ path: [13, 8], style: 'slide' })
      store().completeMove()
      expect(store().teams[0].position).toBe(8)
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.snake' })
    })

    it('stays put when the last snake is behind the team', () => {
      store().scatterTeams([LAST_TILE - 1, 2])
      setTiles({ 6: { type: 'snake', target: 4 } })
      playCard('next-snake')
      expect(store().teams[0].position).toBe(LAST_TILE - 1)
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'chance.noSnake' })
    })

    it('swaps only positions, once, with the opponent selected by the wheel', () => {
      store().startGame(setupTeams(3))
      store().scatterTeams([12, 28, 19])
      const [current, other, selected] = store().teams
      playCard('swap-wheel')
      store().applyWheelSegment(current.id)
      store().applyWheelSegment('move+1')
      expect(store().turn.step).toBe('swapWheel')
      expect(store().teams).toEqual([current, other, selected])
      store().applyWheelSegment(selected.id)
      store().applyWheelSegment(other.id)
      expect(store().teams).toEqual([
        { ...current, position: selected.position },
        other,
        { ...selected, position: current.position },
      ])
      expect(store().turn).toMatchObject({ step: 'postTile', swappedWith: selected.name })
    })
  })

  describe('mega wheel', () => {
    beforeEach(() => {
      store().startGame(setupTeams(3))
      store().scatterTeams([10, 10, 30])
      setTiles({ 10: { type: 'trivia-sport' } })
    })

    // Team 1 landed on team 2 at tile 10.
    function startWheel(...winnerTeamIds: string[]) {
      useGameStore.setState({
        turn: { step: 'postTile', roll: 4 },
        duel: {
          id: 'duel',
          stage: 'wheelSpin',
          tileIndex: 10,
          landingTeamId: 'team-1',
          opponentTeamIds: ['team-2'],
          teamIds: ['team-1', 'team-2', 'team-3'],
          joinedTeamIds: [],
          clientTeams: {},
          answers: {},
          question: { id: 'q', prompt: '', answer: 1, unit: '' },
          winnerTeamIds,
          wheelIndex: 0,
          pending: { questions: true, roll: 4 },
        },
      })
    }

    function spin(segmentId: string) {
      store().spinDuelWheel(segmentId)
      store().continueDuel()
    }

    it('spins again with doubled values after a wheel upgrade', () => {
      startWheel('team-2')
      spin('wheel-upgrade')
      expect(store().duel).toMatchObject({ stage: 'wheelSpin', wheelUpgraded: true })
      store().spinDuelWheel('wheel-upgrade')
      expect(store().duel?.stage).toBe('wheelSpin')
      spin('money+5000')
      expect(store().teams[1].money).toBe(gameConfig.economy.startMoney + 10_000)
      expect(store().duel).toBeUndefined()
      expect(store().turn.step).toBe('question')
    })

    it('shares one jackpot with the positive wheel', () => {
      const { base, increase } = gameConfig.jackpot
      const { startMoney } = gameConfig.economy
      setStep('positiveWheel')
      store().applyWheelSegment('nothing')
      expect(store().jackpot).toBe(base + increase)

      startWheel('team-2', 'team-3')
      spin('wheel-upgrade')
      expect(store().jackpot).toBe(base + 2 * increase)
      store().spinDuelWheel('jackpot')
      expect(store().duel?.jackpotWon).toBe(base + 2 * increase)
      expect(store().teams[1].money).toBe(startMoney + base + 2 * increase)
      expect(store().jackpot).toBe(base)
      store().continueDuel()
      expect(store().duel?.jackpotWon).toBeUndefined()
      spin('money+3000')
      expect(store().jackpot).toBe(base + increase)

      setStep('positiveWheel')
      store().applyWheelSegment('jackpot')
      expect(store().teams[0].money).toBe(startMoney + base + increase)
      expect(store().turn).toMatchObject({ step: 'postTile', jackpotWon: base + increase })
      expect(store().jackpot).toBe(base)
    })

    it('does not carry an upgrade over to the next winner', () => {
      startWheel('team-2', 'team-3')
      spin('wheel-upgrade')
      spin('money+3000')
      spin('money+3000')
      const { startMoney } = gameConfig.economy
      expect(store().teams.map(({ money }) => money)).toEqual([
        startMoney,
        startMoney + 6000,
        startMoney + 3000,
      ])
    })

    it('moves a winner that is not on turn, then resumes the interrupted turn', () => {
      setTiles({ 15: { type: 'ladder', target: 22 }, 22: { type: 'money' } })
      startWheel('team-2')
      spin('move+5')
      expect(store().turn.move).toMatchObject({ path: [10, 11, 12, 13, 14, 15], teamId: 'team-2' })
      store().completeMove()
      expect(store().turn.move).toMatchObject({ path: [15, 22], style: 'climb', teamId: 'team-2' })
      store().completeMove()
      expect(store().teams.map(({ position }) => position)).toEqual([10, 22, 30])
      expect(store().teams[1].money).toBe(
        gameConfig.economy.startMoney + gameConfig.economy.moneyTileReward,
      )
      expect(store().currentTeamIndex).toBe(0)
      expect(store().turn.step).toBe('question')
    })

    it('moves the team on turn as a wheel move, without the question it left behind', () => {
      setTiles({ 20: { type: 'trivia-sport' } })
      startWheel('team-1')
      spin('move+10')
      settle()
      expect(store().teams[0].position).toBe(20)
      expect(store().turn.step).toBe('postTile')
    })

    it('finishes the game when a winner that is not on turn reaches the last tile', () => {
      store().scatterTeams([10, LAST_TILE - 3, 30])
      startWheel('team-2')
      spin('move+5')
      settle()
      expect(store().phase).toBe('finished')
      expect(store().teams[1].position).toBe(LAST_TILE)
    })

    it('plays the tornado after the duel and skips the tile a team was blown off', () => {
      startWheel('team-2')
      spin('tornado')
      expect(store().duel).toBeUndefined()
      expect(store().turn.step).toBe('tornado')
      store().endTurn()
      expect(store().currentTeamIndex).toBe(0)
      store().scatterTeams([30, 10, 10])
      expect(store().teams.map(({ position }) => position)).toEqual([30, 10, 10])
      expect(store().turn.step).toBe('postTile')
    })

    it('knocks back each opponent of the wheel winner independently after the scene', () => {
      startWheel('team-2')
      spin('knockback')
      expect(store().turn.step).toBe('knockback')
      expect(store().teams.map(({ position }) => position)).toEqual([10, 10, 30])
      const rolls = [0.999, 0]
      store().finishKnockback(() => rolls.shift()!)
      expect(store().teams.map(({ position }) => position)).toEqual([5, 10, 27])
      expect(store().turn.step).toBe('postTile')
    })

    it('plays consecutive knockbacks for their respective winners before resuming', () => {
      startWheel('team-2', 'team-3')
      spin('knockback')
      spin('knockback')
      expect(store().turn.knockback?.teamId).toBe('team-2')
      store().finishKnockback(() => 0)
      expect(store().turn.knockback?.teamId).toBe('team-3')
      store().finishKnockback(() => 0)
      expect(store().teams.map(({ position }) => position)).toEqual([4, 7, 27])
      expect(store().turn.step).toBe('postTile')
    })

    it('charges for an immediate shop knockback and resumes the same turn', () => {
      store().scatterTeams([10, 2, 30])
      store().addMoney('team-1', 5000)
      const { turn, teams } = store()
      const price = gameConfig.shop.items.find(({ id }) => id === 'knockback')!.price
      store().buyItem('knockback')
      expect(store().teams[0].money).toBe(teams[0].money - price)
      store().finishKnockback(() => 0.5)
      expect(store().teams.map(({ position }) => position)).toEqual([10, 0, 26])
      expect(store().turn).toEqual(turn)
    })

    it('doubles exactly the next roll of the team that won Verdubbelinda', () => {
      startWheel('team-2')
      spin('verdubbelinda')
      setStep('postTile')
      store().endTurn()
      store().roll(ROLL[4])
      store().finishRoll()
      expect(store().turn).toMatchObject({
        step: 'moving',
        roll: 4,
        doubled: true,
        move: { delayMs: gameConfig.animation.verdubbelindaMs },
      })
      expect(store().turn.move?.path.at(-1)).toBe(18)
      expect(store().teams[1].doubleNextRoll).toBe(false)

      useGameStore.setState({ turn: { step: 'rolling', roll: 4 } })
      store().finishRoll()
      expect(store().turn.doubled).toBeUndefined()
      expect(store().turn.move?.path.at(-1)).toBe(14)
    })

    it('sends Beena after the duel to a team that is not on turn, then resumes the turn', () => {
      startWheel('team-2')
      spin('beena')
      expect(store()).toMatchObject({ turn: { step: 'beena' }, beena: { victimId: 'team-3' } })
      store().stingVictim()
      store().finishBeena()
      expect(store().beena).toBeUndefined()
      expect(store().teams.map(({ stungTurns }) => stungTurns)).toEqual([undefined, undefined, 2])
      expect(store().turn.step).toBe('question')
    })

    it('gives the team on turn two full slow turns if only it can be stung', () => {
      useGameStore.setState({ jailedTeamIds: ['team-3'], teams: store().teams.slice(0, 2) })
      startWheel('team-2')
      spin('beena')
      expect(store().beena?.victimId).toBe('team-1')
      store().stingVictim()
      store().finishBeena()
      setStep('postTile')
      store().endTurn()
      expect(store().teams[0].stungTurns).toBe(2)
    })

    it('still reaches a guaranteed ladder with a doubled roll', () => {
      useGameStore.setState({
        board: store().board.map(({ index }) => ({ index, type: 'start' })),
        teams: store().teams.map((team) => ({
          ...team,
          doubleNextRoll: true,
          guaranteedLadder: true,
        })),
        turn: { step: 'preRoll' },
      })
      setTiles({ 13: { type: 'ladder', target: 25 }, 18: { type: 'ladder', target: 28 } })
      store().roll(ROLL[1])
      store().finishRoll()
      expect(store().turn.move?.path.at(-1)).toBe(18)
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

    it('plays a full turn: roll, move, question, correct answer, wheel, end turn', () => {
      setTiles({ 3: { type: 'trivia-sport' }, 5: { type: 'start' } })
      store().roll(ROLL[3])
      store().finishRoll()
      expect(store().turn).toEqual({
        step: 'moving',
        roll: 3,
        move: { path: [0, 1, 2, 3], style: 'walk', then: 'landing' },
      })
      // The position changes once the pawn has arrived.
      expect(store().teams[0].position).toBe(0)
      store().completeMove(() => 0)
      expect(store().teams[0].position).toBe(3)
      expect(store().turn).toEqual({ step: 'question', roll: 3, questionId: sportId })
      expect(store().usedQuestionIds).toEqual([sportId])

      store().answer(true)
      expect(store().turn.step).toBe('positiveWheel')

      store().applyWheelSegment('move+2')
      expect(store().turn).toMatchObject({
        step: 'moving',
        move: { path: [3, 4, 5], style: 'walk', then: 'effects' },
      })
      store().completeMove()
      expect(store().teams[0].position).toBe(5)
      expect(store().turn).toMatchObject({ step: 'postTile', segmentId: 'move+2' })
      expect(store().phase).toBe('playing')

      store().endTurn()
      expect(store().currentTeamIndex).toBe(1)
      expect(store().turn).toEqual({ step: 'preRoll' })
    })

    it('executes a money tile or snake after a wheel move', () => {
      setTiles({ 5: { type: 'money' } })
      setStep('positiveWheel')
      useGameStore.setState({
        teams: store().teams.map((t, i) => (i === 0 ? { ...t, position: 3 } : t)),
      })
      store().applyWheelSegment('move+2')
      settle()
      expect(store().teams[0].money).toBe(
        gameConfig.economy.startMoney + gameConfig.economy.moneyTileReward,
      )

      setTiles({ 5: { type: 'snake', target: 2 }, 2: { type: 'start' } })
      useGameStore.setState({
        teams: store().teams.map((t, i) => (i === 0 ? { ...t, position: 3 } : t)),
      })
      setStep('positiveWheel')
      store().applyWheelSegment('move+2')
      settle()
      expect(store().teams[0].position).toBe(2)
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.snake' })
    })

    it('grows the jackpot on a positive wheel move but not on the negative wheel', () => {
      const { base, increase } = gameConfig.jackpot
      setStep('positiveWheel')
      store().applyWheelSegment('move+1')
      expect(store().jackpot).toBe(base + increase)
      setStep('negativeWheel')
      store().applyWheelSegment('nothing')
      expect(store().jackpot).toBe(base + increase)
      store().startGame(setupTeams(2))
      expect(store().jackpot).toBe(base)
    })

    it('only completes a move while moving', () => {
      store().completeMove()
      expect(store().turn).toEqual({ step: 'preRoll' })
      expect(store().teams[0].position).toBe(0)
    })

    it('does not repeat questions', () => {
      setTiles({ 1: { type: 'music' }, 2: { type: 'logo' } })
      store().roll(ROLL[1])
      store().finishRoll()
      settle(() => 0)
      const first = store().turn.questionId
      useGameStore.setState({ turn: { step: 'rolling', roll: 1 } })
      store().finishRoll()
      settle(() => 0)
      expect(store().turn.questionId).not.toBe(first)
      expect(store().usedQuestionIds).toHaveLength(2)
    })

    it('asks a logo on a logo tile and routes the answer to the right wheel', () => {
      setTiles({ 2: { type: 'logo' } })
      store().roll(ROLL[2])
      store().finishRoll()
      store().completeMove()
      expect(store().turn.questionId).toMatch(/^logo:/)
      store().answer(false)
      expect(store().turn.step).toBe('negativeWheel')
    })

    it('sends a wrong answer to the negative wheel, where bankrupt empties the wallet', () => {
      setTiles({ 2: { type: 'trivia-world' } })
      store().roll(ROLL[2])
      store().finishRoll()
      settle()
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
      store().applyWheelSegment('does-not-exist')
      store().applyWheelSegment('money-1000') // negative wheel only
      expect(store().turn.step).toBe('positiveWheel')
    })

    it('steals from a randomly chosen largest team and can lose to a smallest team', () => {
      store().startGame(setupTeams(3))
      const players = [['Ada'], ['Bo', 'Cam', 'Dee'], ['Eve', 'Finn', 'Gus']]
      useGameStore.setState({
        teams: store().teams.map((team, index) => ({ ...team, players: players[index] })),
      })
      const rolls = [0.99, 0.5]
      setStep('positiveWheel')
      store().applyWheelSegment('steal-player', () => rolls.shift() ?? 0)
      expect(store().turn).toMatchObject({
        step: 'postTile',
        message: 'turn.playerMoved',
        transferPending: true,
        transfer: { player: 'Finn', fromTeamId: 'team-3', toTeamId: 'team-1' },
      })
      expect(store().teams.map((team) => team.players)).toEqual(players)
      store().completeDeferredTransfer()
      expect(store().teams.map((team) => team.players)).toEqual([
        ['Ada', 'Finn'],
        ['Bo', 'Cam', 'Dee'],
        ['Eve', 'Gus'],
      ])

      store().endTurn()
      setStep('negativeWheel')
      store().applyWheelSegment('lose-player', () => 0.99)
      expect(store().turn.transfer).toEqual({
        player: 'Dee',
        fromTeamId: 'team-2',
        toTeamId: 'team-3',
      })
      expect(store().turn.transferPending).toBe(true)
      expect(store().teams.map((team) => team.players)).toEqual([
        ['Ada', 'Finn'],
        ['Bo', 'Cam', 'Dee'],
        ['Eve', 'Gus'],
      ])
      store().completeDeferredTransfer()
      expect(store().teams.map((team) => team.players)).toEqual([
        ['Ada', 'Finn'],
        ['Bo', 'Cam'],
        ['Eve', 'Gus', 'Dee'],
      ])
    })

    it.each([
      [
        'equal teams',
        [
          ['Ada', 'Bo'],
          ['Cam', 'Dee'],
        ],
        'steal-player',
      ],
      [
        'equal teams',
        [
          ['Ada', 'Bo'],
          ['Cam', 'Dee'],
        ],
        'lose-player',
      ],
      ['the largest team stealing', [['Ada', 'Bo'], ['Cam']], 'steal-player'],
    ])('swaps a player of the team on turn with another team: %s', (_, players, segmentId) => {
      useGameStore.setState({
        teams: store().teams.map((team, index) => ({ ...team, players: players[index] })),
      })
      setStep(segmentId === 'steal-player' ? 'positiveWheel' : 'negativeWheel')
      store().applyWheelSegment(segmentId, () => 0)
      const transfer = {
        player: 'Ada',
        fromTeamId: 'team-1',
        toTeamId: 'team-2',
        returnPlayer: 'Cam',
      }
      expect(store().turn).toMatchObject({ message: 'turn.playersSwapped', transfer })
      store().completeDeferredTransfer()
      expect(store().teams.map((team) => team.players)).toEqual([
        ['Bo', 'Cam'],
        [...players[1].slice(1), 'Ada'],
      ])
      expect(store().turn.transfer).toBeUndefined()
      expect(store().turn.transferred).toEqual(transfer)
    })

    it.each([
      ['steal-player', 1],
      ['lose-player', 0],
    ])('lets the right shield block a swap: %s', (segmentId, shielded) => {
      useGameStore.setState({
        teams: store().teams.map((team, index) =>
          index === shielded ? { ...team, inventory: { shield: 1 } } : team,
        ),
      })
      setStep(segmentId === 'steal-player' ? 'positiveWheel' : 'negativeWheel')
      store().applyWheelSegment(segmentId, () => 0)
      expect(store().turn.shieldBlock?.teamId).toBe(`team-${shielded + 1}`)
      expect(store().turn.transfer).toBeUndefined()
    })

    it('only ends the turn from postTile', () => {
      store().endTurn()
      expect(store().currentTeamIndex).toBe(0)
      setStep('question')
      store().endTurn()
      expect(store().currentTeamIndex).toBe(0)
    })

    it('moves a team up a ladder and down a snake', () => {
      setTiles({
        3: { type: 'ladder', target: 12 },
        13: { type: 'snake', target: 5 },
        5: { type: 'start' },
        12: { type: 'start' },
      })
      store().roll(ROLL[3])
      store().finishRoll()
      store().completeMove()
      expect(store().teams[0].position).toBe(3)
      expect(store().turn).toMatchObject({
        step: 'moving',
        move: { path: [3, 12], style: 'climb', then: 'effects' },
      })
      store().completeMove()
      expect(store().teams[0].position).toBe(12)
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.ladder' })

      store().endTurn()
      useGameStore.setState({
        teams: store().teams.map((team, i) => (i === 1 ? { ...team, position: 12 } : team)),
      })
      store().roll(ROLL[1])
      store().finishRoll()
      store().completeMove()
      expect(store().turn.move).toMatchObject({ path: [13, 5], style: 'slide' })
      store().completeMove()
      expect(store().teams[1].position).toBe(5)
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.snake' })
    })

    it('pays out on a money tile reached by a ladder, but asks no question there', () => {
      setTiles({ 3: { type: 'ladder', target: 12 }, 12: { type: 'money' } })
      store().roll(ROLL[3])
      store().finishRoll()
      settle()
      expect(store().teams[0].position).toBe(12)
      expect(store().teams[0].money).toBe(
        gameConfig.economy.startMoney + gameConfig.economy.moneyTileReward,
      )
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.money' })

      store().endTurn()
      setTiles({ 3: { type: 'ladder', target: 12 }, 12: { type: 'trivia-sport' } })
      store().roll(ROLL[3])
      store().finishRoll()
      settle(() => 0)
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.ladder' })
    })

    it('pays out on a money tile', () => {
      setTiles({ 2: { type: 'money' } })
      store().roll(ROLL[2])
      store().finishRoll()
      settle()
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
      expect(store().turn.move?.path).toEqual([LAST_TILE - 2, LAST_TILE - 1, LAST_TILE])
      settle()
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
      expect(store().phase).toBe('playing')
      settle()
      expect(store().teams[0].position).toBe(LAST_TILE)
      expect(store().phase).toBe('finished')
    })

    it('can be played from start to finish', () => {
      // Deterministic pseudo-random sequence (golden ratio).
      let n = 0
      const rng = () => (n++ * 0.6180339887) % 1
      // Board generation also uses randomness, so seed it with the same sequence.
      store().startGame(setupTeams(2), rng)
      for (let i = 0; i < 5000 && store().phase === 'playing'; i++) {
        store().roll(rng)
        store().finishRoll()
        settle(rng)
        if (store().duel) playDuel('money+3000')
        if (store().turn.step === 'question') store().answer(true)
        if (store().turn.step === 'chance') {
          store().revealChanceCard()
          store().dismissChanceCard()
        }
        if (store().turn.step === 'draw') {
          useGameStore.setState({ turn: { ...store().turn, message: 'draw.started' } })
          useGameStore.setState({
            turn: { ...store().turn, step: 'postTile', message: 'draw.result' },
          })
          store().answer(true)
        }
        if (store().turn.step === '30seconds') {
          store().start30Seconds(rng)
          store().stop30Seconds()
          store().score30Seconds(0)
          store().set30SecondsDie(1)
          store().finish30Seconds()
        }
        if (store().turn.step === 'positiveWheel') store().applyWheelSegment('move+1')
        if (store().turn.step === 'negativeWheel') store().applyWheelSegment('move-1')
        if (store().turn.step === 'swapWheel') {
          store().applyWheelSegment(store().teams[1 - store().currentTeamIndex].id)
        }
        settle(rng)
        store().endTurn()
      }
      expect(store().phase).toBe('finished')
      expect(store().teams.some((team) => team.position === LAST_TILE)).toBe(true)
    })

    it('does not ask a question on the tile after a wheel move', () => {
      setTiles({ 3: { type: 'trivia-sport' } })
      setStep('positiveWheel')
      store().applyWheelSegment('move+3')
      settle(() => 0)
      expect(store().teams[0].position).toBe(3)
      expect(store().turn.step).toBe('postTile')
    })
  })

  describe('ribbon', () => {
    const HALF = gameConfig.board.tileCount / 2 - 1

    afterEach(() => {
      gameConfig.board.ribbonAfterTiles = []
    })

    beforeEach(() => {
      gameConfig.board.ribbonAfterTiles = ['halfway']
      store().startGame(setupTeams(4))
      setTiles({
        [HALF - 1]: { type: 'start' },
        [HALF]: { type: 'start' },
        [HALF + 1]: { type: 'money' },
        [HALF + 2]: { type: 'money' },
        [HALF + 3]: { type: 'money' },
      })
    })

    const rollFrom = (position: number, value: keyof typeof ROLL) => {
      store().scatterTeams([position, 1, 2, 3])
      store().roll(ROLL[value])
      store().finishRoll()
      store().completeMove()
    }
    const reward = gameConfig.economy.startMoney + gameConfig.economy.moneyTileReward

    it('finishes the move, duels with all teams and only then plays the tile, once', () => {
      rollFrom(HALF - 1, 4)
      expect(store().ribbons).toEqual([{ after: HALF, broken: true }])
      expect(store().teams[0]).toMatchObject({
        position: HALF + 3,
        money: gameConfig.economy.startMoney,
      })
      expect(store().duel).toMatchObject({
        stage: 'announcement',
        tileIndex: HALF + 3,
        teamIds: ['team-1', 'team-2', 'team-3', 'team-4'],
        opponentTeamIds: ['team-2', 'team-3', 'team-4'],
      })
      playDuel()
      settle()
      expect(store().duel).toBeUndefined()
      expect(store().teams[0]).toMatchObject({ position: HALF + 3, money: reward })
      expect(store().turn).toMatchObject({ step: 'postTile', roll: 4, message: 'turn.money' })
    })

    it('does not repeat duel questions during a game and resets them for a new game', () => {
      rollFrom(HALF - 1, 4)
      const firstQuestionId = store().duel!.question.id
      expect(store().usedDuelQuestionIds).toEqual([firstQuestionId])
      playDuel()
      settle()

      useGameStore.setState({
        ribbons: [{ after: HALF + 4, broken: false }],
        turn: {
          step: 'moving',
          roll: 2,
          move: {
            path: [HALF + 3, HALF + 4, HALF + 5],
            style: 'walk',
            then: 'landing',
          },
        },
      })
      store().completeMove(() => 0)
      const secondQuestionId = store().duel!.question.id
      expect(secondQuestionId).not.toBe(firstQuestionId)
      expect(store().usedDuelQuestionIds).toEqual([firstQuestionId, secondQuestionId])

      store().startGame(setupTeams(4))
      expect(store().usedDuelQuestionIds).toEqual([])
    })

    it('skips a duel when all questions were used and still resolves the landing tile', () => {
      setTiles({ [HALF + 3]: { type: 'money' } })
      useGameStore.setState({ usedDuelQuestionIds: duelQuestions.map(({ id }) => id) })

      rollFrom(HALF - 1, 4)

      expect(store().duel).toBeUndefined()
      expect(store().turn).toMatchObject({ step: 'postTile', message: 'turn.money' })
      expect(store().teams[0].money).toBe(
        gameConfig.economy.startMoney + gameConfig.economy.moneyTileReward,
      )
    })

    it.each([
      ['trivia-sport', 'question'],
      ['chance', 'chance'],
      ['draw', 'draw'],
      ['30seconds', '30seconds'],
    ] as const)('holds back a %s tile until the duel is over', (type, step) => {
      setTiles({ [HALF + 2]: { type } })
      rollFrom(HALF, 2)
      expect(store().turn.step).toBe('postTile')
      expect(store().usedQuestionIds).toEqual([])
      playDuel()
      settle()
      expect(store().turn).toMatchObject({ step, roll: 2 })
    })

    it('breaks on a backward move too, and only once per game', () => {
      store().scatterTeams([HALF + 1, 1, 2, 3])
      setStep('negativeWheel')
      store().applyWheelSegment('move-2')
      store().completeMove()
      expect(store().duel).toBeDefined()
      playDuel()
      settle()
      expect(store().teams[0].position).toBe(HALF - 1)

      setStep('positiveWheel')
      store().applyWheelSegment('move+3')
      settle()
      expect(store().duel).toBeUndefined()
      expect(store().teams[0].position).toBe(HALF + 2)
    })

    it('holds one duel for all ribbons and the pawn on the destination of one move', () => {
      useGameStore.setState({
        ribbons: [HALF, HALF + 2].map((after) => ({ after, broken: false })),
      })
      store().scatterTeams([HALF, HALF + 3, 2, 3])
      store().roll(ROLL[3])
      store().finishRoll()
      store().completeMove()
      expect(store().ribbons.every(({ broken }) => broken)).toBe(true)
      playDuel()
      settle()
      expect(store().duel).toBeUndefined()
      expect(store().teams[0]).toMatchObject({ position: HALF + 3, money: reward })
    })

    it('plays the new tile when a duel prize or a tornado moved the pawn', () => {
      setTiles({ [HALF + 7]: { type: 'trivia-sport' } })
      rollFrom(HALF, 2)
      playDuel('move+5', 'team-1')
      expect(store().turn.move).toMatchObject({ then: 'landing' })
      settle()
      expect(store().teams[0]).toMatchObject({
        position: HALF + 7,
        money: gameConfig.economy.startMoney,
      })
      expect(store().turn.step).toBe('question')

      store().startGame(setupTeams(4))
      setTiles({ 10: { type: 'chance' } })
      rollFrom(HALF, 2)
      playDuel('tornado', 'team-2')
      expect(store().turn.step).toBe('tornado')
      store().scatterTeams([10, 20, 21, 22])
      settle()
      expect(store().turn.step).toBe('chance')
    })

    it('starts a new duel when a prize move breaks another ribbon, then unwinds both', () => {
      useGameStore.setState({
        ribbons: [5, HALF].map((after) => ({ after, broken: false })),
      })
      setTiles({ 9: { type: 'money' } })
      store().scatterTeams([HALF - 1, 4, 20, 21])
      store().roll(ROLL[4])
      store().finishRoll()
      store().completeMove()
      playDuel('move+5', 'team-2')
      store().completeMove()
      expect(store().duel).toMatchObject({ landingTeamId: 'team-2', tileIndex: 9 })
      playDuel()
      settle()
      expect(store().teams.map(({ position }) => position)).toEqual([HALF + 3, 9, 20, 21])
      const { startMoney } = gameConfig.economy
      expect(store().teams.map(({ money }) => money)).toEqual([
        reward,
        reward,
        startMoney,
        startMoney,
      ])
      expect(store().currentTeamIndex).toBe(0)
      expect(store().turn.step).toBe('postTile')
    })

    it('wins on the finish without a duel', () => {
      useGameStore.setState({ ribbons: [{ after: LAST_TILE - 1, broken: false }] })
      rollFrom(LAST_TILE - 2, 4)
      expect(store().duel).toBeUndefined()
      expect(store().phase).toBe('finished')
    })

    it('stays put when the board grows and is whole again in a new game', () => {
      store().extendBoard()
      expect(store().ribbons).toEqual([{ after: HALF, broken: false }])
      rollFrom(HALF, 1)
      store().startGame(setupTeams(2))
      expect(store().ribbons).toEqual([{ after: HALF, broken: false }])
    })

    it('still plays the tile when the page is refreshed during the duel', async () => {
      rollFrom(HALF - 1, 4)
      await useGameStore.persist.rehydrate()
      playDuel()
      settle()
      expect(store().teams[0]).toMatchObject({ position: HALF + 3, money: reward })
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

  describe('cosmetics shop', () => {
    it('rejects duplicate, unaffordable and out-of-turn actions', () => {
      store().startGame(setupTeams(2))
      store().toggleCosmetic('party-hat')
      store().buyCosmetic('golden-pawn')
      expect(store().teams[0].equipped).toEqual({})
      expect(store().teams[0].cosmetics).toEqual([])
      store().buyCosmetic('party-hat')
      store().addMoney('team-1', 1500)
      store().buyCosmetic('party-hat')
      expect(store().teams[0].money).toBe(
        gameConfig.economy.startMoney +
          1500 -
          gameConfig.shop.cosmetics.find(({ id }) => id === 'party-hat')!.price,
      )
      useGameStore.setState({ turn: { step: 'negativeWheel' } })
      store().buyCosmetic('top-hat')
      store().toggleCosmetic('party-hat')
      expect(store().teams[0].equipped).toEqual({ head: 'party-hat' })
      expect(store().teams[0].cosmetics).toEqual(['party-hat'])
      expect(store().teams[1].cosmetics).toEqual([])
    })

    it('replaces only its slot and persists ownership separately from the equipped items', async () => {
      store().startGame(setupTeams(2))
      const costs = ['party-hat', 'sunglasses', 'top-hat'].map(
        (id) => gameConfig.shop.cosmetics.find((cosmetic) => cosmetic.id === id)!.price,
      )
      store().addMoney(
        'team-1',
        costs.reduce((total, cost) => total + cost, 0),
      )
      store().buyCosmetic('party-hat')
      store().buyCosmetic('sunglasses')
      useGameStore.setState({ turn: { step: 'postTile' } })
      store().buyCosmetic('top-hat')
      expect(store().teams[0].equipped).toEqual({ head: 'top-hat', face: 'sunglasses' })
      store().toggleCosmetic('top-hat')
      await useGameStore.persist.rehydrate()
      expect(store().teams[0]).toMatchObject({
        money: gameConfig.economy.startMoney,
        cosmetics: ['party-hat', 'sunglasses', 'top-hat'],
        equipped: { face: 'sunglasses' },
      })
      expect(store().teams[0].equipped.head).toBeUndefined()
    })
  })

  describe('shop items', () => {
    const { startMoney } = gameConfig.economy
    const price = (id: string) => gameConfig.shop.items.find((item) => item.id === id)!.price

    beforeEach(() => {
      store().startGame(setupTeams(2))
      store().scatterTeams([10, 20])
    })

    const giveShield = (index: number) =>
      useGameStore.setState({
        teams: store().teams.map((team, i) =>
          i === index ? { ...team, inventory: { shield: 1 } } : team,
        ),
      })

    it('sells Verdubbelinda once and doubles the next roll', () => {
      store().buyItem('verdubbelinda')
      expect(store().teams[0].doubleNextRoll).toBeFalsy()
      store().addMoney('team-1', 5000)
      store().buyItem('verdubbelinda')
      store().buyItem('verdubbelinda')
      expect(store().teams[0].money).toBe(startMoney + 5000 - price('verdubbelinda'))
      store().roll(ROLL[4])
      store().finishRoll()
      expect(store().turn).toMatchObject({ doubled: true })
      expect(store().turn.move?.path.at(-1)).toBe(18)
    })

    it('lets Beena sting another team, which rolls at most 2 for two turns', () => {
      store().buyItem('beena')
      expect(store().beena).toBeUndefined()
      store().addMoney('team-1', 5000)
      store().buyItem('beena')
      store().buyItem('beena')
      expect(store().teams[0].money).toBe(startMoney + 5000 - price('beena'))
      expect(store().beena?.victimId).toBe('team-2')
      store().roll(ROLL[6])
      expect(store().turn.step).toBe('preRoll')
      store().stingVictim()
      store().finishBeena()

      const rolls = Array.from({ length: 6 }, () => {
        store().roll(ROLL[6])
        const { roll } = store().turn
        setStep('postTile')
        store().endTurn()
        return roll
      })
      expect(rolls).toEqual([6, 2, 6, 2, 6, 6])
      expect(store().teams[1].stungTurns).toBe(0)
    })

    it('immediately scatters every team when buying a tornado and resumes the turn', () => {
      store().addMoney('team-1', price('tornado'))
      const resume = store().turn
      store().buyItem('tornado')
      expect(store().turn).toMatchObject({ step: 'tornado', tornado: { resume } })
      expect(store().teams[0].money).toBe(startMoney)

      store().scatterTeams([12, 24])
      expect(store().teams.map(({ position }) => position)).toEqual([12, 24])
      expect(store().turn).toEqual(resume)
    })

    it.each(['move-2', 'money-1000', 'bankrupt'])('blocks %s exactly once', (segmentId) => {
      store().addMoney('team-1', 5000)
      store().buyItem('shield')
      store().buyItem('shield')
      const money = startMoney + 5000 - price('shield')
      setStep('negativeWheel')
      store().applyWheelSegment(segmentId)
      expect(store().turn).toMatchObject({
        step: 'postTile',
        message: 'turn.shieldBlocked',
        shieldBlock: { teamId: 'team-1', segmentId },
      })
      expect(store().teams[0]).toMatchObject({ position: 10, money, inventory: { shield: 0 } })

      setStep('negativeWheel')
      store().applyWheelSegment(segmentId)
      expect(store().turn.shieldBlock).toBeUndefined()
    })

    it('keeps the shield when the result costs nothing', () => {
      giveShield(0)
      for (const segmentId of ['nothing', 'money+500', 'bankrupt']) {
        store().addMoney('team-1', -store().teams[0].money)
        setStep('negativeWheel')
        store().applyWheelSegment(segmentId)
        expect(store().turn.shieldBlock).toBeUndefined()
      }
      expect(store().teams[0].inventory.shield).toBe(1)
    })

    it('stops another team from stealing a player', () => {
      useGameStore.setState({
        teams: store().teams.map((team, i) => (i === 0 ? { ...team, players: ['Ada'] } : team)),
      })
      giveShield(1)
      setStep('positiveWheel')
      store().applyWheelSegment('steal-player', () => 0)
      expect(store().turn).toMatchObject({ shieldBlock: { teamId: 'team-2' } })
      expect(store().turn.transfer).toBeUndefined()
      expect(store().teams[1].players).toHaveLength(2)
    })

    it('blocks a swap only for the team that would move back', () => {
      giveShield(0)
      useGameStore.setState({ turn: { step: 'swapWheel' } })
      store().applyWheelSegment('team-2')
      expect(store().teams.map(({ position }) => position)).toEqual([20, 10])
      expect(store().teams[0].inventory.shield).toBe(1)

      useGameStore.setState({ turn: { step: 'swapWheel' } })
      store().applyWheelSegment('team-2')
      expect(store().teams.map(({ position }) => position)).toEqual([20, 10])
      expect(store().turn.shieldBlock?.teamId).toBe('team-1')
    })
  })

  describe('persistence', () => {
    it('hydrates a browser without a saved game', async () => {
      localStorage.clear()
      await useGameStore.persist.rehydrate()
      expect(useGameStore.persist.hasHydrated()).toBe(true)
    })

    it('falls back from rolling to preRoll on rehydrate and keeps other steps', async () => {
      store().startGame(setupTeams(2))
      useGameStore.setState({ turn: { step: 'rolling', roll: 5 } })
      await useGameStore.persist.rehydrate()
      expect(store().turn).toEqual({ step: 'preRoll' })

      useGameStore.setState({ turn: { step: 'positiveWheel', roll: 5 } })
      await useGameStore.persist.rehydrate()
      expect(store().turn).toEqual({ step: 'positiveWheel', roll: 5 })
      expect(store().board).toHaveLength(gameConfig.board.tileCount)

      // A move is kept, so the board replays it.
      const moving = {
        step: 'moving' as const,
        roll: 2,
        move: { path: [0, 1, 2], style: 'walk' as const, then: 'landing' as const },
      }
      useGameStore.setState({ turn: moving })
      await useGameStore.persist.rehydrate()
      expect(store().turn).toEqual(moving)
      expect(store().teams[0].position).toBe(0)
    })
  })

  describe('companion', () => {
    beforeEach(() => store().startGame(setupTeams(2)))

    const placeTeam = (position: number) =>
      useGameStore.setState({
        teams: store().teams.map((team, i) => (i === 0 ? { ...team, position } : team)),
      })

    it('rerolls a question within the same category and never brings the old one back', () => {
      setTiles({ 2: { type: 'trivia-sport' } })
      store().roll(ROLL[2])
      store().finishRoll()
      settle(() => 0)
      const broken = store().turn.questionId
      store().rerollQuestion(() => 0)
      const replacement = questions.find((q) => q.id === store().turn.questionId)
      expect(replacement?.id).not.toBe(broken)
      expect(replacement?.category).toBe('sport')
      expect(store().usedQuestionIds).toEqual([broken, replacement?.id])
      expect(store().turn).toMatchObject({ step: 'question', roll: 2 })
    })

    it('only rerolls while a question is open', () => {
      store().rerollQuestion()
      expect(store().turn).toEqual({ step: 'preRoll' })
      expect(store().usedQuestionIds).toEqual([])
    })

    it('extends the board between moves; the game is only won on the new finish', () => {
      const { tiles } = gameConfig.companion.extend
      store().extendBoard()
      expect(store().board).toHaveLength(LAST_TILE + 1 + tiles)
      expect(store().board[LAST_TILE].type).not.toBe('finish')

      // The old finish may have become a new snake's head; make it a plain tile.
      setTiles({ [LAST_TILE]: { type: 'trivia-sport' } })
      placeTeam(LAST_TILE - 1)
      setStep('positiveWheel')
      store().applyWheelSegment('move+1')
      settle()
      expect(store().phase).toBe('playing')

      setStep('positiveWheel')
      store().applyWheelSegment('move+10')
      settle()
      expect(store().teams[0].position).toBe(LAST_TILE + tiles)
      expect(store().phase).toBe('finished')
    })

    it.each(['preRoll', 'postTile'] as const)('pauses %s for exactly one Santa gift', (step) => {
      useGameStore.setState({ turn: { step } })
      const { board, teams, turn, startSanta, advanceSanta } = store()
      startSanta()
      const intro = store().santa!
      startSanta()
      store().extendBoard()
      store().roll()
      store().endTurn()
      expect(store().santa).toBe(intro)
      expect(store().board).toBe(board)
      advanceSanta(intro)
      advanceSanta(intro)
      expect(store().santa?.stage).toBe('expanding')
      expect(store().board).toHaveLength(board.length + gameConfig.companion.extend.tiles)
      advanceSanta(store().santa!)
      expect(store().santa?.stage).toBe('outro')
      advanceSanta(store().santa!)
      expect(store().santa).toBeUndefined()
      expect(store().teams).toBe(teams)
      expect(store().turn).toBe(turn)
      startSanta()
      advanceSanta(intro)
      expect(store().santa?.stage).toBe('intro')
    })

    it.each([false, true])('reloads without a Santa lock (landed: %s)', async (landed) => {
      const { board } = store()
      store().startSanta()
      if (landed) store().advanceSanta(store().santa!)
      await useGameStore.persist.rehydrate()
      expect(store().santa).toBeUndefined()
      expect(store().board).toHaveLength(
        board.length + (landed ? gameConfig.companion.extend.tiles : 0),
      )
    })

    it('does not extend the board during a move or a question', () => {
      setStep('rolling')
      store().startSanta()
      store().extendBoard()
      setStep('question')
      store().startSanta()
      expect(store().santa).toBeUndefined()
      store().extendBoard()
      expect(store().board).toHaveLength(LAST_TILE + 1)
    })

    it('springs the snake trap after the next roll and moves the closest snake', () => {
      setTiles({ 3: { type: 'trivia-sport' }, 6: { type: 'snake', target: 2 } })
      store().armSnakeTrap(true)
      store().roll(ROLL[3])
      store().finishRoll()
      store().completeMove()
      expect(store().snakeTrapArmed).toBe(false)
      expect(store().board[3]).toEqual({ index: 3, type: 'snake', target: 1 })
      expect(store().board[6]).toEqual({ index: 6, type: 'trivia-sport' })
      expect(store().turn).toMatchObject({
        step: 'moving',
        message: 'turn.snake',
        move: { path: [3, 1], style: 'slide', delayMs: gameConfig.animation.snakeTrapMs },
      })
      settle()
      expect(store().teams[0].position).toBe(1)
    })

    it('keeps the snake trap armed after a wheel move or when it cannot be placed', () => {
      setTiles({ 3: { type: 'ladder', target: 12 } })
      store().armSnakeTrap(true)
      store().roll(ROLL[3])
      store().finishRoll()
      settle()
      expect(store().teams[0].position).toBe(12)
      expect(store().snakeTrapArmed).toBe(true)

      store().armSnakeTrap(false)
      expect(store().snakeTrapArmed).toBe(false)
    })
  })
})
