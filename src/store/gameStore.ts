import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { gameConfig } from '../config/game.config'
import type { CosmeticId, EquippedCosmetics, ItemId, PawnId, Tile } from '../config/types'
import thirtyWords from '../data/30seconds.json'
import { lastTile } from '../data/board'
import { challengePool, getChallenge } from '../data/challenges'
import { drawingWords } from '../data/draw'
import { closestDuelWinners, duelQuestions } from '../data/duel'
import type { MessageKey } from '../i18n'
import { extendBoard, generateBoard } from '../lib/board'
import { buyCosmetic, buyItem, hasItem, toggleCosmetic } from '../lib/shop'
import { moveSnakeUnder } from '../lib/snakeTrap'
import { transferPlayer, type Transfer } from '../lib/teams'
import {
  applyWheelEffect,
  crossedRibbons,
  isSetback,
  megaWheelEntries,
  pickQuestion,
  resolveLanding,
  ribbonTiles,
  rollDie,
  spinJackpot,
  walkPath,
  wheelEntries,
  type Ribbon,
  type WheelKind,
} from '../lib/turn'

export interface Team {
  id: string
  name: string
  color: string
  pawn: PawnId
  players: string[]
  position: number
  doubleRollTurns?: number
  backwardNextTurn?: boolean
  // Verdubbelinda: the next die roll counts double.
  doubleNextRoll?: boolean
  // The next roll lands on a ladder, if one is in reach.
  guaranteedLadder?: boolean
  // Stung by Beena: turns left with a swollen, slow pawn and low rolls.
  stungTurns?: number
  money: number
  inventory: Partial<Record<ItemId, number>>
  cosmetics: CosmeticId[]
  equipped: EquippedCosmetics
}

export type Phase = 'setup' | 'playing' | 'finished'

export type TurnStep =
  | 'preRoll'
  | 'rolling'
  | 'rolled'
  | 'moving'
  | 'question'
  | 'draw'
  | '30seconds'
  | 'chance'
  | 'positiveWheel'
  | 'negativeWheel'
  | 'swapWheel'
  // A tornado won in a duel; scatterTeams continues the turn.
  | 'tornado'
  // Beena won in a duel; finishBeena continues the turn.
  | 'beena'
  | 'knockback'
  | 'postTile'

export function canShop(phase: Phase, step: TurnStep): boolean {
  return isIdle(phase, step)
}

// Between moves: nothing is rolling, moving or waiting for an answer.
export function isIdle(phase: Phase, step: TurnStep): boolean {
  return phase === 'playing' && (step === 'preRoll' || step === 'postTile')
}

export interface Move {
  // Tiles from the current position to the destination.
  path: number[]
  style: 'walk' | 'slide' | 'climb'
  // `landing`: the destination tile does its thing; `effects`: only money and snake/ladder
  // apply (after a jump or wheel move, no question); `postTile`: the turn just continues;
  // `duelReward`: like `effects` for a team that is not on turn, then the next duel reward.
  then: 'landing' | 'effects' | 'postTile' | 'duelReward'
  // Moves this team instead of the current one.
  teamId?: string
  // The ribbon duel of this move is over; only its tile still has to do its thing.
  dueled?: boolean
  // Wait before moving (the snake trap first shows the garland crawling in).
  delayMs?: number
}

export type DuelReward =
  | { type: 'tornado' }
  | { type: 'beena'; teamId: string }
  | { type: 'knockback'; teamId: string }
  | { type: 'move'; teamId: string; steps: number }

// What a duel interrupted: a tile that still has to do its thing, or a move that broke a ribbon
// and still has to play the tile the pawn is on after the duel.
type PendingTurn =
  | { questions: boolean; roll?: number; message?: MessageKey; segmentId?: string }
  | { resume: Turn & { move: Move } }

// Mega wheel results that play on the board once the duel is over, and the turn it interrupted.
interface DuelRewards {
  queue: DuelReward[]
  tileIndex: number
  pending: PendingTurn
}

export interface Turn {
  step: TurnStep
  roll?: number
  firstRoll?: number
  questionId?: string
  drawCategory?: string
  drawWord?: string
  thirtyWords?: string[]
  thirtyStage?: 'ready' | 'active' | 'scoring' | 'result'
  thirtyDeadline?: number
  thirtyCorrect?: number
  thirtyDie?: number
  thirtyResult?: number
  // i18n key explaining what happened on the tile / wheel (shown in postTile).
  message?: MessageKey
  // Wheel segment that was hit, for the `turn.wheelResult` message.
  segmentId?: string
  jackpotWon?: number
  chanceCardId?: string
  chanceRevealed?: boolean
  chanceMessage?: MessageKey
  extraTurn?: boolean
  swappedWith?: string
  transfer?: Transfer
  // Chance-card transfers wait for the thief scene to finish before changing team membership.
  transferPending?: boolean
  // While `moving`: the board animates it and then calls completeMove.
  move?: Move
  // While `moving`: Verdubbelinda doubled this roll.
  doubled?: boolean
  // A shield stopped this wheel result; without a segment it was the swap wheel.
  shieldBlock?: { teamId: string; segmentId?: string }
  duelRewards?: DuelRewards
  knockback?: { teamId: string; resume?: Turn }
  tornado?: { resume: Turn }
}

export type DuelStage =
  | 'announcement'
  | 'join'
  | 'question'
  | 'answers'
  | 'reveal'
  | 'winner'
  | 'wheelIntro'
  | 'wheelSpin'
  | 'wheelResult'

export interface DuelState {
  id: string
  stage: DuelStage
  tileIndex: number
  landingTeamId: string
  opponentTeamIds: string[]
  teamIds: string[]
  joinedTeamIds: string[]
  clientTeams: Record<string, string>
  answers: Record<string, number>
  question: (typeof duelQuestions)[number]
  winnerTeamIds: string[]
  wheelIndex: number
  wheelResult?: string
  jackpotWon?: number
  // The current winner spins the doubled wheel.
  wheelUpgraded?: boolean
  rewards?: DuelReward[]
  pending: PendingTurn
}

// A team as configured on the setup screen.
export interface TeamSetup {
  name: string
  color: string
  pawn: PawnId
  players: string[]
}

export interface GameSetup {
  // In turn order: the team that starts is first.
  teams: TeamSetup[]
}

const patchTeam = (teams: Team[], index: number, patch: Partial<Team>): Team[] =>
  teams.map((team, i) => (i === index ? { ...team, ...patch } : team))

function swapPositions(teams: Team[], current: Team, target: Team): Team[] {
  return teams.map((team) => {
    if (team.id === current.id) return { ...team, position: target.position }
    if (team.id === target.id) return { ...team, position: current.position }
    return team
  })
}

// Beena never stings the team that sent her, and leaves the team on turn and jailed teams alone
// unless nobody else is left.
function sendBeena(
  { teams, currentTeamIndex, jailedTeamIds }: TileState,
  senderId: string,
  rng: () => number,
): GameState['beena'] {
  const others = teams.filter(({ id }) => id !== senderId)
  const preferred = others.filter(
    ({ id }) => id !== teams[currentTeamIndex].id && !jailedTeamIds.includes(id),
  )
  const pool = preferred.length > 0 ? preferred : others
  if (pool.length === 0) return
  return { victimId: pool[Math.floor(rng() * pool.length)].id, key: Date.now() }
}

// Uses up the team's shield to stop a wheel result; undefined if it has none.
function blockWithShield(
  teams: Team[],
  teamId: string,
  roll: number | undefined,
  segmentId?: string,
): Pick<GameState, 'teams' | 'turn'> | undefined {
  if (!teams.some((team) => team.id === teamId && hasItem(team, 'shield'))) return
  return {
    teams: teams.map((team) =>
      team.id === teamId ? { ...team, inventory: { ...team.inventory, shield: 0 } } : team,
    ),
    turn: {
      step: 'postTile',
      roll,
      message: 'turn.shieldBlocked',
      shieldBlock: { teamId, segmentId },
    },
  }
}

// Ribbon duels include every team; landing duels include only the teams on that tile.
function createDuel(
  teams: Team[],
  landingTeam: Team,
  opponentTeamIds: string[],
  usedDuelQuestionIds: string[],
  rng: () => number,
  allTeams = false,
): { duel: Omit<DuelState, 'pending'>; usedDuelQuestionIds: string[] } | undefined {
  const unusedQuestions = duelQuestions.filter(({ id }) => !usedDuelQuestionIds.includes(id))
  if (unusedQuestions.length === 0) return
  const question = unusedQuestions[Math.floor(rng() * unusedQuestions.length)]
  return {
    duel: {
      id: `${Date.now()}-${Math.floor(rng() * 1_000_000_000)}`,
      stage: 'announcement',
      tileIndex: landingTeam.position,
      landingTeamId: landingTeam.id,
      opponentTeamIds,
      teamIds: allTeams ? teams.map((team) => team.id) : [landingTeam.id, ...opponentTeamIds],
      joinedTeamIds: [],
      clientTeams: {},
      answers: {},
      question,
      winnerTeamIds: [],
      wheelIndex: 0,
    },
    usedDuelQuestionIds: [...usedDuelQuestionIds, question.id],
  }
}

type TileState = Pick<
  GameState,
  | 'teams'
  | 'currentTeamIndex'
  | 'board'
  | 'ribbons'
  | 'usedQuestionIds'
  | 'usedDrawingWords'
  | 'jailedTeamIds'
>

// What the tile under the current team does after a move. `questions: false` skips question tiles.
function resolveTile(
  state: TileState,
  turn: Turn,
  rng: () => number,
  questions: boolean,
): Partial<Pick<GameState, 'phase' | 'teams' | 'turn' | 'usedQuestionIds' | 'usedDrawingWords'>> {
  const { teams, currentTeamIndex, board, usedQuestionIds, usedDrawingWords } = state
  const { roll } = turn
  const team = teams[currentTeamIndex]
  const tile = board[team.position]
  const landing = resolveLanding(tile, gameConfig)
  // Keeps the message of the move that led here (snake, ladder, wheel).
  const postTile: Turn = {
    step: 'postTile',
    roll,
    message: turn.message,
    segmentId: turn.segmentId,
  }
  switch (landing.kind) {
    case 'finish':
      return { phase: 'finished', turn: postTile }
    case 'jump': {
      const ladder = tile.type === 'ladder'
      const move: Move = {
        path: [team.position, landing.to],
        style: ladder ? 'climb' : 'slide',
        then: 'effects',
      }
      return {
        turn: { step: 'moving', roll, message: ladder ? 'turn.ladder' : 'turn.snake', move },
      }
    }
    case 'money':
      return {
        teams: patchTeam(teams, currentTeamIndex, { money: team.money + landing.amount }),
        turn: { ...postTile, message: 'turn.money' },
      }
    case 'question': {
      if (!questions) return { turn: postTile }
      const picked = pickQuestion(
        challengePool(landing.tileType, usedQuestionIds),
        usedQuestionIds,
        rng,
      )
      return {
        usedQuestionIds: picked.usedIds,
        turn: { step: 'question', roll, questionId: picked.question.id },
      }
    }
    case 'draw': {
      if (!questions) return { turn: postTile }
      const available = drawingWords.filter(
        ({ Onderwerp }) => !usedDrawingWords.includes(Onderwerp),
      )
      if (!available.length) return { turn: postTile }
      const assignment = available[Math.floor(rng() * available.length)]
      return {
        usedDrawingWords: [...usedDrawingWords, assignment.Onderwerp],
        turn: {
          step: 'draw',
          roll,
          drawCategory: assignment.Categorie,
          drawWord: assignment.Onderwerp,
        },
      }
    }
    case '30seconds':
      if (!questions) return { turn: postTile }
      return { turn: { step: '30seconds', roll, thirtyStage: 'ready' } }
    case 'chance': {
      const cards = gameConfig.chanceCards.filter(
        (card) =>
          (card.type !== 'swap-wheel' || teams.length > 1) &&
          (card.type !== 'thief' || new Set(teams.map((team) => team.players.length)).size > 1),
      )
      if (cards.length === 0) return { turn: postTile }
      const types = [...new Set(cards.map((card) => card.type))]
        .map((type) => ({
          type,
          weight: gameConfig.weights.chanceCards[type] ?? 0,
        }))
        .filter(({ weight }) => weight > 0)
      const totalWeight = types.reduce((sum, { weight }) => sum + weight, 0)
      if (totalWeight === 0) return { turn: postTile }
      let pick = rng() * totalWeight
      let selectedType = types[types.length - 1].type
      for (const entry of types) {
        pick -= entry.weight
        if (pick < 0) {
          selectedType = entry.type
          break
        }
      }
      const matching = cards.filter((card) => card.type === selectedType)
      const card = matching[Math.floor(rng() * matching.length)]
      return { turn: { step: 'chance', roll, chanceCardId: card.id } }
    }
    default:
      return { turn: postTile }
  }
}

// Starts the next queued duel reward; with none left the interrupted turn resumes.
function playDuelRewards(
  state: TileState,
  { queue, tileIndex, pending }: DuelRewards,
  rng: () => number,
): ReturnType<typeof resolveTile> & Pick<GameState, 'beena'> {
  const { teams, currentTeamIndex, board } = state
  const resume = 'resume' in pending ? pending.resume : undefined
  const resumeTeamId = resume?.move.teamId ?? teams[currentTeamIndex].id
  const [reward, ...rest] = queue
  if (!reward) {
    if ('resume' in pending) {
      const { move } = pending.resume
      const path = teams.filter(({ id }) => id === resumeTeamId).map(({ position }) => position)
      return { turn: { ...pending.resume, move: { ...move, path } } }
    }
    const { questions, ...resumed } = pending
    const turn: Turn = { step: 'postTile', ...resumed }
    // A team that was blown off the duel tile no longer plays it.
    if (teams[currentTeamIndex].position !== tileIndex) return { turn }
    const next = resolveTile(state, turn, rng, questions)
    if (next.turn?.move) next.turn.move.delayMs = gameConfig.animation.snakeTrapMs
    return next
  }
  const duelRewards = { queue: rest, tileIndex, pending }
  const { roll } = 'resume' in pending ? pending.resume : pending
  if (reward.type === 'tornado') {
    return { turn: { step: 'tornado', roll, duelRewards } }
  }
  if (reward.type === 'beena') {
    const beena = sendBeena(state, reward.teamId, rng)
    if (!beena) return playDuelRewards(state, duelRewards, rng)
    return { beena, turn: { step: 'beena', roll, duelRewards } }
  }
  if (reward.type === 'knockback') {
    return { turn: { step: 'knockback', roll, duelRewards, knockback: { teamId: reward.teamId } } }
  }
  const team = teams.find(({ id }) => id === reward.teamId)
  if (!team) return playDuelRewards(state, duelRewards, rng)
  const path = walkPath(team.position, reward.steps, lastTile(board))
  // The team that broke a ribbon moves last; the new tile replaces the one it was on.
  if (resume && team.id === resumeTeamId) {
    const then = resume.move.then === 'postTile' ? 'effects' : resume.move.then
    return { turn: { ...resume, move: { ...resume.move, path, then, dueled: false } } }
  }
  // The current team moves last, as an ordinary wheel move.
  if (!resume && team.id === teams[currentTeamIndex].id) {
    return { turn: { step: 'moving', roll, move: { path, style: 'walk', then: 'effects' } } }
  }
  return {
    turn: {
      step: 'moving',
      roll,
      move: { path, style: 'walk', then: 'duelReward', teamId: team.id },
      duelRewards,
    },
  }
}

export type SantaSceneState = { stage: 'intro' | 'expanding' | 'outro' }

interface GameState {
  phase: Phase
  board: Tile[]
  teams: Team[]
  currentTeamIndex: number
  turn: Turn
  usedQuestionIds: string[]
  usedDuelQuestionIds: string[]
  usedDrawingWords: string[]
  jailedTeamIds: string[]
  // Current value of the progressive jackpot, shared by all wheels.
  jackpot: number
  // Companion app: the next die roll moves the closest snake under the team.
  snakeTrapArmed: boolean
  bigPawnTurns: Record<string, number>
  bigPawnFreshTeamIds: string[]
  duel?: DuelState
  // Beena is flying towards this team; the turn waits until she is gone.
  beena?: { victimId: string; key: number }
  // Fixed at the start of the game, so it stays put when the board grows.
  ribbons: Ribbon[]
  santa?: SantaSceneState
  // Kept across resets; without a volume the config default applies.
  musicVolume?: number
  musicMuted: boolean
  changeMusicVolume: (direction: 'up' | 'down') => void
  muteMusic: (muted: boolean) => void
  startSanta: () => void
  advanceSanta: (expected: SantaSceneState) => void
  startGame: (setup: GameSetup, rng?: () => number) => void
  // preRoll -> rolling (the Die animation then calls finishRoll).
  roll: (rng?: () => number) => void
  start30Seconds: (rng?: () => number) => void
  timeout30Seconds: () => void
  stop30Seconds: () => void
  score30Seconds: (correct: number) => void
  set30SecondsDie: (die: number) => void
  finish30Seconds: () => void
  // rolling -> moving along the rolled number of tiles.
  finishRoll: () => void
  // moving -> the destination is reached (called by the board animation).
  completeMove: (rng?: () => number) => void
  advanceDuel: () => void
  joinDuelTeam: (clientId: string, teamId: string) => void
  submitDuelAnswer: (clientId: string, teamId: string, answer: number) => void
  spinDuelWheel: (segmentId: string) => void
  continueDuel: () => void
  // question -> positiveWheel / negativeWheel
  answer: (correct: boolean) => void
  revealChanceCard: () => void
  dismissChanceCard: () => void
  completeDeferredTransfer: () => void
  // positiveWheel / negativeWheel -> postTile (or finished)
  applyWheelSegment: (segmentId: string, rng?: () => number) => void
  scatterTeams: (positions: number[]) => void
  stingVictim: () => void
  finishBeena: (rng?: () => number) => void
  finishKnockback: (rng?: () => number) => void
  // postTile -> next team's preRoll
  endTurn: () => void
  addMoney: (teamId: string, amount: number) => void
  buyCosmetic: (id: CosmeticId) => void
  toggleCosmetic: (id: CosmeticId) => void
  buyItem: (id: ItemId, rng?: () => number) => void
  // Companion app: another question of the same category (for a broken one).
  rerollQuestion: (rng?: () => number) => void
  // Companion app: more tiles after the finish (see lib/board.ts).
  extendBoard: (rng?: () => number) => void
  armSnakeTrap: (armed: boolean) => void
  claimFreeCosmetic: (id: CosmeticId) => void
  flattenPawn: (teamId: string, position: number) => void
  resetGame: () => void
}

const initialState = {
  phase: 'setup' as Phase,
  board: [] as Tile[],
  teams: [] as Team[],
  currentTeamIndex: 0,
  turn: { step: 'preRoll' } as Turn,
  usedQuestionIds: [] as string[],
  usedDuelQuestionIds: [] as string[],
  usedDrawingWords: [] as string[],
  jailedTeamIds: [] as string[],
  jackpot: gameConfig.jackpot.base,
  snakeTrapArmed: false,
  bigPawnTurns: {} as Record<string, number>,
  bigPawnFreshTeamIds: [] as string[],
  duel: undefined,
  beena: undefined,
  ribbons: [] as Ribbon[],
  santa: undefined,
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...initialState,
      musicMuted: false,

      changeMusicVolume: (direction) =>
        set(({ musicVolume = gameConfig.backgroundMusicVolume }) => ({
          musicVolume: Math.min(1, Math.max(0.01, musicVolume * (direction === 'up' ? 1.25 : 0.8))),
        })),
      muteMusic: (muted) => set({ musicMuted: muted }),

      startGame: (setup, rng = Math.random) =>
        set({
          ...initialState,
          phase: 'playing',
          ribbons: ribbonTiles(gameConfig.board).map((after) => ({ after, broken: false })),
          board: generateBoard(gameConfig, rng),
          teams: setup.teams.map((team, i) => ({
            id: `team-${i + 1}`,
            name: team.name,
            color: team.color,
            pawn: team.pawn,
            players: [...team.players],
            position: 0,
            money: gameConfig.economy.startMoney,
            inventory: {},
            cosmetics: [],
            equipped: {},
          })),
        }),

      roll: (rng = Math.random) => {
        const { phase, turn, teams, currentTeamIndex, board } = get()
        if (phase !== 'playing' || get().santa || get().beena || turn.step !== 'preRoll') return
        const team = teams[currentTeamIndex]
        const die = team.stungTurns
          ? { ...gameConfig.die, max: gameConfig.sting.dieMax }
          : gameConfig.die
        let value = rollDie(die, rng)
        // Of two rolls, only the second one decides where the team lands.
        const lastRoll = !team.doubleRollTurns || turn.firstRoll !== undefined
        if (team.guaranteedLadder && lastRoll) {
          const direction = team.backwardNextTurn ? -1 : 1
          const factor = team.doubleNextRoll ? 2 : 1
          const values = board
            .filter((tile) => tile.type === 'ladder')
            .map(
              (tile) => ((tile.index - team.position) * direction) / factor - (turn.firstRoll ?? 0),
            )
            .filter((roll) => Number.isInteger(roll) && roll >= die.min && roll <= die.max)
          if (values.length > 0) value = Math.min(...values)
        }
        set({ turn: { ...turn, step: 'rolling', roll: value } })
      },

      start30Seconds: (rng = Math.random) => {
        const { phase, turn } = get()
        if (phase !== 'playing' || turn.step !== '30seconds' || turn.thirtyStage !== 'ready') return
        const pool = [...thirtyWords]
        const words: string[] = []
        while (words.length < 6 && pool.length) {
          const index = Math.floor(rng() * pool.length)
          words.push(pool.splice(index, 1)[0])
        }
        if (words.length !== 6) return
        set({
          turn: {
            ...turn,
            thirtyStage: 'active',
            thirtyWords: words,
            thirtyDeadline: Date.now() + 30_000,
          },
        })
      },

      timeout30Seconds: () => {
        const { phase, turn } = get()
        if (
          phase === 'playing' &&
          turn.step === '30seconds' &&
          turn.thirtyStage === 'active' &&
          Date.now() >= (turn.thirtyDeadline ?? Infinity)
        ) {
          set({ turn: { ...turn, thirtyStage: 'scoring' } })
        }
      },

      stop30Seconds: () => {
        const { phase, turn } = get()
        if (phase === 'playing' && turn.step === '30seconds' && turn.thirtyStage === 'active') {
          set({ turn: { ...turn, thirtyStage: 'scoring' } })
        }
      },

      score30Seconds: (correct) => {
        const { phase, turn } = get()
        if (
          phase !== 'playing' ||
          turn.step !== '30seconds' ||
          turn.thirtyStage !== 'scoring' ||
          !Number.isInteger(correct) ||
          correct < 0 ||
          correct > 6
        ) {
          return
        }
        set({
          turn: {
            ...turn,
            thirtyCorrect: correct,
            ...(turn.thirtyDie === undefined
              ? {}
              : { thirtyStage: 'result', thirtyResult: correct - turn.thirtyDie }),
          },
        })
      },

      set30SecondsDie: (die) => {
        const { phase, turn } = get()
        if (
          phase !== 'playing' ||
          turn.step !== '30seconds' ||
          turn.thirtyStage !== 'scoring' ||
          !Number.isInteger(die) ||
          die < 1 ||
          die > 6
        ) {
          return
        }
        set({
          turn: {
            ...turn,
            thirtyDie: die,
            ...(turn.thirtyCorrect === undefined
              ? {}
              : { thirtyStage: 'result', thirtyResult: turn.thirtyCorrect - die }),
          },
        })
      },

      finish30Seconds: () => {
        const { phase, turn, teams, currentTeamIndex, board } = get()
        if (
          phase !== 'playing' ||
          turn.step !== '30seconds' ||
          turn.thirtyStage !== 'result' ||
          turn.thirtyResult === undefined
        ) {
          return
        }
        const team = teams[currentTeamIndex]
        const path = walkPath(team.position, turn.thirtyResult, lastTile(board))
        set({
          turn: {
            step: 'moving',
            roll: turn.roll,
            move: { path, style: 'walk', then: 'postTile' },
          },
        })
      },

      finishRoll: () => {
        const { phase, turn, teams, currentTeamIndex, board } = get()
        if (phase !== 'playing' || turn.step !== 'rolling' || turn.roll === undefined) return
        const team = teams[currentTeamIndex]
        if (team.doubleRollTurns && turn.firstRoll === undefined) {
          set({ turn: { step: 'preRoll', firstRoll: turn.roll } })
          return
        }
        const doubled = Boolean(team.doubleNextRoll)
        const steps = ((turn.firstRoll ?? 0) + turn.roll) * (doubled ? 2 : 1)
        const path = walkPath(
          team.position,
          team.backwardNextTurn ? -steps : steps,
          lastTile(board),
        )
        set({
          teams:
            team.doubleRollTurns || team.backwardNextTurn || doubled || team.guaranteedLadder
              ? patchTeam(teams, currentTeamIndex, {
                  guaranteedLadder: false,
                  doubleRollTurns: team.doubleRollTurns ? team.doubleRollTurns - 1 : 0,
                  backwardNextTurn: false,
                  doubleNextRoll: false,
                })
              : teams,
          turn: {
            ...turn,
            step: 'moving',
            ...(doubled ? { doubled } : {}),
            move: {
              path,
              style: 'walk',
              then: 'landing',
              ...(doubled ? { delayMs: gameConfig.animation.verdubbelindaMs } : {}),
            },
          },
        })
      },

      completeMove: (rng = Math.random) => {
        const state = get()
        const { phase, turn, currentTeamIndex } = state
        if (phase !== 'playing' || state.duel || turn.step !== 'moving' || !turn.move) return
        const { path } = turn.move
        const position = path[path.length - 1]
        const crossed = crossedRibbons(path[0], position, state.ribbons)
        // Reaching the finish wins the game right away.
        if (crossed.length > 0 && position !== lastTile(state.board)) {
          const teamId = turn.move.teamId ?? state.teams[currentTeamIndex].id
          const teamIndex = state.teams.findIndex(({ id }) => id === teamId)
          const teams = patchTeam(state.teams, teamIndex, { position })
          const team = teams[teamIndex]
          const others = teams.filter(({ id }) => id !== team.id).map(({ id }) => id)
          const createdDuel = createDuel(teams, team, others, state.usedDuelQuestionIds, rng, true)
          const ribbons = state.ribbons.map((ribbon) =>
            crossed.includes(ribbon) ? { ...ribbon, broken: true } : ribbon,
          )
          const resume: Turn & { move: NonNullable<Turn['move']> } = {
            ...turn,
            move: {
              ...turn.move!,
              path: [position],
              style: 'walk',
              delayMs: undefined,
              dueled: true,
            },
          }
          if (!createdDuel) {
            set({ teams, ribbons, turn: resume })
            get().completeMove(rng)
            return
          }
          set({
            teams,
            ribbons,
            turn: { step: 'postTile', roll: turn.roll },
            usedDuelQuestionIds: createdDuel.usedDuelQuestionIds,
            duel: {
              ...createdDuel.duel,
              pending: {
                resume: { ...resume, doubled: undefined },
              },
            },
          })
          return
        }
        if (turn.move.then === 'duelReward' && turn.duelRewards) {
          const { move, duelRewards } = turn
          const tile = state.board[position]
          const landing = resolveLanding(tile, gameConfig)
          const earned = landing.kind === 'money' ? landing.amount : 0
          const moved = state.teams.map((team) =>
            team.id === move.teamId ? { ...team, position, money: team.money + earned } : team,
          )
          if (landing.kind === 'finish') {
            set({ phase: 'finished', teams: moved, turn: { step: 'postTile', roll: turn.roll } })
          } else if (landing.kind === 'jump') {
            const style = tile.type === 'ladder' ? 'climb' : 'slide'
            set({
              teams: moved,
              turn: { ...turn, move: { ...move, path: [position, landing.to], style } },
            })
          } else {
            set({
              teams: moved,
              ...playDuelRewards({ ...state, teams: moved }, duelRewards, rng),
            })
          }
          return
        }
        const teams = patchTeam(state.teams, currentTeamIndex, { position })
        if (turn.move.then !== 'postTile') {
          let { board, snakeTrapArmed } = state
          if (snakeTrapArmed && turn.move.then === 'landing') {
            // A natural snake does the trap's job too; otherwise it waits for the next roll.
            const trapped =
              board[position].type === 'snake' ? board : moveSnakeUnder(board, position)
            snakeTrapArmed = !trapped
            board = trapped ?? board
          }
          const opponentTeamIds = teams
            .filter((team, index) => index !== currentTeamIndex && team.position === position)
            .map((team) => team.id)
          if (!turn.move.dueled && position !== lastTile(board) && opponentTeamIds.length > 0) {
            const createdDuel = createDuel(
              teams,
              teams[currentTeamIndex],
              opponentTeamIds,
              state.usedDuelQuestionIds,
              rng,
            )
            if (createdDuel) {
              set({
                phase: 'playing',
                teams,
                board,
                snakeTrapArmed,
                usedDuelQuestionIds: createdDuel.usedDuelQuestionIds,
                turn: {
                  step: 'postTile',
                  roll: turn.roll,
                  message: turn.message,
                  segmentId: turn.segmentId,
                },
                duel: {
                  ...createdDuel.duel,
                  pending: {
                    questions: turn.move.then === 'landing',
                    roll: turn.roll,
                    message: turn.message,
                    segmentId: turn.segmentId,
                  },
                },
              })
              return
            }
          }
          const next = resolveTile(
            { ...state, teams, board },
            turn,
            rng,
            turn.move.then === 'landing',
          )
          if (board !== state.board && next.turn?.move) {
            next.turn.move.delayMs = gameConfig.animation.snakeTrapMs
          }
          set({ teams, board, snakeTrapArmed, ...next })
          return
        }
        set({
          phase: position === lastTile(state.board) ? 'finished' : 'playing',
          teams,
          turn: {
            step: 'postTile',
            roll: turn.roll,
            message: turn.message,
            segmentId: turn.segmentId,
          },
        })
      },

      advanceDuel: () => {
        const duel = get().duel
        if (!duel) return
        if (duel.stage === 'announcement') set({ duel: { ...duel, stage: 'join' } })
        else if (duel.stage === 'answers') set({ duel: { ...duel, stage: 'reveal' } })
        else if (duel.stage === 'reveal')
          set({
            duel: {
              ...duel,
              stage: 'winner',
              winnerTeamIds: closestDuelWinners(duel.answers, duel.question.answer),
            },
          })
        else if (duel.stage === 'winner') set({ duel: { ...duel, stage: 'wheelIntro' } })
        else if (duel.stage === 'wheelIntro') set({ duel: { ...duel, stage: 'wheelSpin' } })
      },

      joinDuelTeam: (clientId, teamId) => {
        const duel = get().duel
        const clientTeams = duel?.clientTeams ?? {}
        const existingClientTeam = clientTeams[clientId]
        const existingOwner = Object.entries(clientTeams).find(
          ([owner, claimedTeamId]) => owner !== clientId && claimedTeamId === teamId,
        )?.[0]
        const existingOwnerTeams = existingOwner
          ? Object.entries(clientTeams)
              .filter(([owner]) => owner === existingOwner)
              .map(([, ownedTeamId]) => ownedTeamId)
          : []
        const recoverLegacyClaim = Boolean(
          duel &&
          existingOwner &&
          !Object.hasOwn(duel.answers, teamId) &&
          existingOwnerTeams.length > 1,
        )
        if (
          !duel ||
          (duel.stage !== 'join' && duel.stage !== 'question') ||
          !clientId ||
          !duel.teamIds.includes(teamId) ||
          (existingOwner && !recoverLegacyClaim) ||
          (existingClientTeam !== undefined && existingClientTeam !== teamId) ||
          (duel.joinedTeamIds.includes(teamId) && existingClientTeam !== teamId && existingOwner)
        )
          return
        const updatedClientTeams = { ...clientTeams }
        if (recoverLegacyClaim && existingOwner) delete updatedClientTeams[existingOwner]
        const joinedTeamIds = duel.joinedTeamIds.includes(teamId)
          ? duel.joinedTeamIds
          : [...duel.joinedTeamIds, teamId]
        set({
          duel: {
            ...duel,
            joinedTeamIds,
            clientTeams: { ...updatedClientTeams, [clientId]: teamId },
            stage:
              duel.stage === 'question' || joinedTeamIds.length === duel.teamIds.length
                ? 'question'
                : 'join',
          },
        })
      },

      submitDuelAnswer: (clientId, teamId, answer) => {
        const duel = get().duel
        if (
          !duel ||
          duel.stage !== 'question' ||
          duel.clientTeams[clientId] !== teamId ||
          !duel.joinedTeamIds.includes(teamId) ||
          Object.hasOwn(duel.answers, teamId) ||
          !Number.isSafeInteger(answer) ||
          answer < 0 ||
          answer > 1_000_000_000
        )
          return
        const answers = { ...duel.answers, [teamId]: answer }
        set({
          duel: {
            ...duel,
            answers,
            stage: Object.keys(answers).length === duel.teamIds.length ? 'answers' : 'question',
          },
        })
      },

      spinDuelWheel: (segmentId) => {
        const { duel, board } = get()
        if (!duel || duel.stage !== 'wheelSpin') return
        const entries = megaWheelEntries(gameConfig, duel.wheelUpgraded)
        const entry = entries.find((item) => item.id === segmentId)
        const winnerId = duel.winnerTeamIds[duel.wheelIndex]
        if (!entry || !winnerId) return
        const { def } = entry
        const { jackpot, jackpotWon } = spinJackpot(entries, entry, get().jackpot, gameConfig)
        const rewards = [...(duel.rewards ?? [])]
        let { teams } = get()
        if (def.type === 'tornado') rewards.push({ type: 'tornado' })
        else if (def.type === 'beena') rewards.push({ type: 'beena', teamId: winnerId })
        else if (def.type === 'knockback') rewards.push({ type: 'knockback', teamId: winnerId })
        else if (def.type === 'move') {
          rewards.push({ type: 'move', teamId: winnerId, steps: def.steps })
        } else {
          teams = teams.map((team) => {
            if (team.id !== winnerId) return team
            if (def.type === 'verdubbelinda') return { ...team, doubleNextRoll: true }
            if (def.type === 'shield')
              return { ...team, inventory: { ...team.inventory, shield: 1 } }
            if (jackpotWon !== undefined) return { ...team, money: team.money + jackpotWon }
            return { ...team, ...applyWheelEffect(def, team, lastTile(board)) }
          })
        }
        set({
          teams,
          jackpot,
          duel: { ...duel, stage: 'wheelResult', wheelResult: segmentId, jackpotWon, rewards },
        })
      },

      continueDuel: () => {
        const state = get()
        const duel = state.duel
        if (!duel || duel.stage !== 'wheelResult') return
        const result = megaWheelEntries(gameConfig, duel.wheelUpgraded).find(
          ({ id }) => id === duel.wheelResult,
        )
        if (result?.def.type === 'wheel-upgrade') {
          set({
            duel: { ...duel, stage: 'wheelSpin', wheelResult: undefined, wheelUpgraded: true },
          })
          return
        }
        const nextWheelIndex = duel.wheelIndex + 1
        if (nextWheelIndex < duel.winnerTeamIds.length) {
          set({
            duel: {
              ...duel,
              stage: 'wheelSpin',
              wheelIndex: nextWheelIndex,
              wheelResult: undefined,
              jackpotWon: undefined,
              wheelUpgraded: false,
            },
          })
          return
        }
        const { rewards = [], landingTeamId, tileIndex, pending } = duel
        const movesLandingTeam = (reward: DuelReward) =>
          reward.type === 'move' && reward.teamId === landingTeamId
        const queue = [
          ...rewards.filter((reward) => !movesLandingTeam(reward)),
          ...rewards.filter(movesLandingTeam),
        ]
        set({
          duel: undefined,
          ...playDuelRewards(state, { queue, tileIndex, pending }, Math.random),
        })
      },

      answer: (correct) => {
        const { phase, turn } = get()
        const drawResult = turn.step === 'postTile' && turn.message?.startsWith('draw.')
        if (phase !== 'playing' || (turn.step !== 'question' && !drawResult)) return
        set({ turn: { step: correct ? 'positiveWheel' : 'negativeWheel', roll: turn.roll } })
      },

      revealChanceCard: () => {
        const { phase, turn, teams, currentTeamIndex, jailedTeamIds, board } = get()
        if (phase !== 'playing' || turn.step !== 'chance' || turn.chanceRevealed) return
        const card = gameConfig.chanceCards.find(({ id }) => id === turn.chanceCardId)
        if (!card) return
        let nextTeams = teams
        let message: MessageKey
        if (card.type === 'all-money') {
          nextTeams = teams.map((team) => ({ ...team, money: team.money + card.amount }))
          message = 'chance.allMoney'
        } else if (card.type === 'jail') {
          set({
            jailedTeamIds: jailedTeamIds.includes(teams[currentTeamIndex].id)
              ? jailedTeamIds
              : [...jailedTeamIds, teams[currentTeamIndex].id],
            turn: { ...turn, chanceRevealed: true, chanceMessage: 'chance.jail' },
          })
          return
        } else if (card.type !== 'swap-last' && card.type !== 'swap-first') {
          const current = teams[currentTeamIndex]
          const message: MessageKey = `chance.${card.type}`
          let changed = teams
          let playerTransfer: Transfer | undefined
          if (card.type === 'start-double-roll')
            changed = patchTeam(teams, currentTeamIndex, { position: 0, doubleRollTurns: 3 })
          if (card.type === 'backward')
            changed = patchTeam(teams, currentTeamIndex, { backwardNextTurn: true })
          if (card.type === 'start-money')
            changed = patchTeam(teams, currentTeamIndex, {
              position: 0,
              money: current.money + card.amount,
            })
          if (card.type === 'tile-33')
            changed = patchTeam(teams, currentTeamIndex, {
              position: Math.min(33, lastTile(board)),
            })
          if (card.type === 'rename-kruujers')
            changed = patchTeam(teams, currentTeamIndex, { name: 'Kruujers' })
          if (card.type === 'bankrupt') changed = patchTeam(teams, currentTeamIndex, { money: 0 })
          if (card.type === 'lose-items')
            changed = patchTeam(teams, currentTeamIndex, {
              inventory: {},
              cosmetics: [],
              equipped: {},
            })
          if (card.type === 'guaranteed-ladder')
            changed = patchTeam(teams, currentTeamIndex, { guaranteedLadder: true })
          if (card.type === 'big-pawn')
            set((state) => ({
              bigPawnTurns: { ...state.bigPawnTurns, [current.id]: 3 },
              bigPawnFreshTeamIds: [...new Set([...state.bigPawnFreshTeamIds, current.id])],
            }))
          if (card.type === 'thief') {
            const counts = teams.map((team) => team.players.length)
            const high = Math.max(...counts),
              low = Math.min(...counts)
            if (high !== low) {
              const moved = transferPlayer(
                teams,
                currentTeamIndex,
                current.players.length === high ? 'lose-player' : 'steal-player',
                Math.random,
              )
              if (moved) {
                changed = moved.teams
                playerTransfer = moved.transfer
              }
            }
          }
          const transferPending = card.type === 'thief' && Boolean(playerTransfer)
          set({
            teams: transferPending ? teams : changed,
            turn: {
              ...turn,
              chanceRevealed: true,
              chanceMessage: message,
              ...(playerTransfer ? { transfer: playerTransfer } : {}),
              ...(transferPending ? { transferPending: true } : {}),
            },
          })
          return
        } else {
          const current = teams[currentTeamIndex]
          const others = teams.filter((_, index) => index !== currentTeamIndex)
          const currentIsTarget =
            others.length > 0 &&
            (card.type === 'swap-last'
              ? current.position <= Math.min(...others.map((team) => team.position))
              : current.position >= Math.max(...others.map((team) => team.position)))
          if (others.length === 0 || currentIsTarget) {
            set({
              turn: {
                ...turn,
                chanceRevealed: true,
                chanceMessage: currentIsTarget
                  ? card.type === 'swap-last'
                    ? 'chance.alreadyLast'
                    : 'chance.alreadyFirst'
                  : card.type === 'swap-last'
                    ? 'chance.swapLast'
                    : 'chance.swapFirst',
              },
            })
            return
          }
          const target =
            card.type === 'swap-last'
              ? others.reduce((lowest, team) => (team.position < lowest.position ? team : lowest))
              : others.reduce((highest, team) =>
                  team.position > highest.position ? team : highest,
                )
          nextTeams = swapPositions(teams, current, target)
          message = card.type === 'swap-last' ? 'chance.swapLast' : 'chance.swapFirst'
        }
        set({ teams: nextTeams, turn: { ...turn, chanceRevealed: true, chanceMessage: message } })
      },

      dismissChanceCard: () => {
        const { phase, turn, board, teams, currentTeamIndex } = get()
        if (phase !== 'playing' || turn.step !== 'chance' || !turn.chanceRevealed) return
        const card = gameConfig.chanceCards.find(({ id }) => id === turn.chanceCardId)
        if (card?.type === 'next-snake') {
          const position = teams[currentTeamIndex].position
          const snake = board.find(
            (tile) => tile.index > position && tile.type === 'snake' && tile.target !== undefined,
          )
          if (!snake) {
            set({ turn: { step: 'postTile', roll: turn.roll, message: 'chance.noSnake' } })
            return
          }
          const path = walkPath(position, snake.index - position, lastTile(board))
          set({
            turn: {
              step: 'moving',
              roll: turn.roll,
              move: { path, style: 'walk', then: 'effects' },
            },
          })
          return
        }
        if (card?.type === 'swap-wheel' && teams.length > 1) {
          set({ turn: { step: 'swapWheel', roll: turn.roll } })
          return
        }
        if (card?.type === 'positive-wheel' || card?.type === 'negative-wheel') {
          set({
            turn: {
              step: card.type === 'positive-wheel' ? 'positiveWheel' : 'negativeWheel',
              roll: turn.roll,
            },
          })
          return
        }
        set({
          turn: {
            step: 'postTile',
            roll: turn.roll,
            message: turn.chanceMessage,
            chanceCardId: turn.chanceCardId,
            transfer: turn.transfer,
            ...(card?.type === 'extra-turn' ? { extraTurn: true } : {}),
            ...(turn.transferPending ? { transferPending: true } : {}),
            ...(card?.type === 'bankrupt' ? { segmentId: 'bankrupt' } : {}),
          },
        })
      },

      completeDeferredTransfer: () => {
        const { phase, turn, teams } = get()
        if (
          phase !== 'playing' ||
          turn.step !== 'postTile' ||
          !turn.transferPending ||
          !turn.transfer
        )
          return
        const { player, fromTeamId, toTeamId } = turn.transfer
        const nextTeams = teams.map((team) => {
          if (team.id === fromTeamId) {
            return { ...team, players: team.players.filter((member) => member !== player) }
          }
          if (team.id === toTeamId && !team.players.includes(player)) {
            return { ...team, players: [...team.players, player] }
          }
          return team
        })
        const nextTurn = { ...turn }
        delete nextTurn.transfer
        delete nextTurn.transferPending
        set({ teams: nextTeams, turn: nextTurn })
      },

      applyWheelSegment: (segmentId, rng = Math.random) => {
        const { phase, turn, teams, currentTeamIndex, board } = get()
        if (phase !== 'playing' || get().duel) return
        if (turn.step === 'swapWheel') {
          const current = teams[currentTeamIndex]
          const target = teams.find((team) => team.id === segmentId && team.id !== current.id)
          if (!target) return
          if (current.position !== target.position) {
            const movedBack = current.position > target.position ? current : target
            const blocked = blockWithShield(teams, movedBack.id, turn.roll)
            if (blocked) {
              set(blocked)
              return
            }
          }
          set({
            teams: swapPositions(teams, current, target),
            turn: {
              step: 'postTile',
              roll: turn.roll,
              message: 'turn.swapped',
              swappedWith: target.name,
            },
          })
          return
        }
        if (turn.step !== 'positiveWheel' && turn.step !== 'negativeWheel') return
        const kind: WheelKind = turn.step === 'positiveWheel' ? 'positive' : 'negative'
        const entries = wheelEntries(kind, gameConfig, { teams, teamIndex: currentTeamIndex })
        const entry = entries.find((candidate) => candidate.id === segmentId)
        if (!entry) return
        const team = teams[currentTeamIndex]
        const { jackpot, jackpotWon } = spinJackpot(entries, entry, get().jackpot, gameConfig)
        const result: Turn = {
          step: 'postTile',
          roll: turn.roll,
          message: 'turn.wheelResult',
          segmentId,
          jackpotWon,
        }
        if (entry.def.type === 'steal-player' || entry.def.type === 'lose-player') {
          const moved = transferPlayer(teams, currentTeamIndex, entry.def.type, rng)
          if (moved) {
            const { fromTeamId } = moved.transfer
            set({
              jackpot,
              ...(blockWithShield(teams, fromTeamId, turn.roll, segmentId) ?? {
                turn: {
                  ...result,
                  message: 'turn.playerMoved',
                  transfer: moved.transfer,
                  transferPending: true,
                },
              }),
            })
          }
          return
        }
        if (isSetback(entry.def, team)) {
          const blocked = blockWithShield(teams, team.id, turn.roll, segmentId)
          if (blocked) {
            set({ jackpot, ...blocked })
            return
          }
        }
        // Wheel moves trigger money and snake/ladder on the destination, not questions.
        if (entry.def.type === 'move') {
          const path = walkPath(team.position, entry.def.steps, lastTile(board))
          set({
            jackpot,
            turn: { ...result, step: 'moving', move: { path, style: 'walk', then: 'effects' } },
          })
          return
        }
        set({
          jackpot,
          teams: patchTeam(
            teams,
            currentTeamIndex,
            jackpotWon === undefined
              ? applyWheelEffect(entry.def, team, lastTile(board))
              : { money: team.money + jackpotWon },
          ),
          turn: result,
        })
      },

      finishKnockback: (rng = Math.random) => {
        const state = get()
        const { step, knockback, duelRewards } = state.turn
        if (state.phase !== 'playing' || step !== 'knockback' || !knockback) return
        const teams = state.teams.map((team) => {
          if (team.id === knockback.teamId) return team
          const steps = 3 + Math.floor(rng() * 3)
          return { ...team, position: Math.max(0, team.position - steps) }
        })
        set({
          teams,
          ...(duelRewards
            ? playDuelRewards({ ...state, teams }, duelRewards, rng)
            : { turn: knockback.resume ?? { step: 'postTile' } }),
        })
      },

      scatterTeams: (positions) => {
        const state = get()
        const { phase, board, turn } = state
        if (
          phase !== 'playing' ||
          state.duel ||
          positions.length !== state.teams.length ||
          board.length === 0
        )
          return
        const teams = state.teams.map((team, index) => ({
          ...team,
          position: Math.min(Math.max(0, Math.floor(positions[index])), lastTile(board)),
        }))
        set({
          teams,
          ...(turn.step === 'tornado' && turn.duelRewards
            ? playDuelRewards({ ...state, teams }, turn.duelRewards, Math.random)
            : turn.step === 'tornado'
              ? { turn: turn.tornado?.resume ?? { step: 'postTile' } }
              : {}),
        })
      },

      stingVictim: () => {
        const { beena, teams, currentTeamIndex } = get()
        if (!beena) return
        // The turn a team is stung in does not count, so it still gets its full slow turns.
        const turns = gameConfig.sting.turns
        set({
          teams: teams.map((team, index) =>
            team.id === beena.victimId
              ? { ...team, stungTurns: index === currentTeamIndex ? turns + 1 : turns }
              : team,
          ),
        })
      },

      finishBeena: (rng = Math.random) => {
        const state = get()
        const { beena, turn } = state
        if (!beena) return
        set({
          beena: undefined,
          ...(turn.step === 'beena' && turn.duelRewards
            ? playDuelRewards(state, turn.duelRewards, rng)
            : {}),
        })
      },

      endTurn: () => {
        const {
          phase,
          turn,
          teams,
          currentTeamIndex,
          jailedTeamIds,
          bigPawnTurns,
          bigPawnFreshTeamIds,
        } = get()
        if (phase !== 'playing' || turn.step !== 'postTile') return
        if (get().duel || get().santa || get().beena) return
        let nextTeamIndex = turn.extraTurn
          ? currentTeamIndex
          : (currentTeamIndex + 1) % teams.length
        const remainingJailed = new Set(jailedTeamIds)
        for (let skipped = 0; skipped < teams.length; skipped++) {
          const nextTeamId = teams[nextTeamIndex].id
          if (!remainingJailed.delete(nextTeamId)) break
          nextTeamIndex = (nextTeamIndex + 1) % teams.length
        }
        const remainingBigPawnTurns = { ...bigPawnTurns }
        const currentTeamId = teams[currentTeamIndex].id
        const remainingBigPawnFreshTeamIds = bigPawnFreshTeamIds.filter(
          (id) => id !== currentTeamId,
        )
        const pawnWasJustGrown = bigPawnFreshTeamIds.includes(currentTeamId)
        if (!pawnWasJustGrown && remainingBigPawnTurns[currentTeamId] !== undefined) {
          remainingBigPawnTurns[currentTeamId] -= 1
          if (remainingBigPawnTurns[currentTeamId] <= 0) delete remainingBigPawnTurns[currentTeamId]
        }
        const { stungTurns } = teams[currentTeamIndex]
        set({
          ...(stungTurns
            ? { teams: patchTeam(teams, currentTeamIndex, { stungTurns: stungTurns - 1 }) }
            : {}),
          currentTeamIndex: nextTeamIndex,
          jailedTeamIds: [...remainingJailed],
          bigPawnTurns: remainingBigPawnTurns,
          bigPawnFreshTeamIds: remainingBigPawnFreshTeamIds,
          turn: { step: 'preRoll' },
        })
      },

      // Money never drops below 0.
      addMoney: (teamId, amount) =>
        set((state) =>
          state.duel || state.santa
            ? {}
            : {
                teams: state.teams.map((team) =>
                  team.id === teamId ? { ...team, money: Math.max(0, team.money + amount) } : team,
                ),
              },
        ),

      buyCosmetic: (id) => {
        const { phase, turn, teams, currentTeamIndex } = get()
        const team = teams[currentTeamIndex]
        const def = gameConfig.shop.cosmetics.find((cosmetic) => cosmetic.id === id)
        if (!canShop(phase, turn.step) || get().duel || get().santa || !team || !def) return
        const purchase = buyCosmetic(team, def)
        if (purchase) set({ teams: patchTeam(teams, currentTeamIndex, purchase) })
      },

      toggleCosmetic: (id) => {
        const { phase, turn, teams, currentTeamIndex } = get()
        const team = teams[currentTeamIndex]
        const def = gameConfig.shop.cosmetics.find((cosmetic) => cosmetic.id === id)
        if (!canShop(phase, turn.step) || get().duel || get().santa || !team || !def) return
        const equipped = toggleCosmetic(team, def)
        if (equipped) set({ teams: patchTeam(teams, currentTeamIndex, { equipped }) })
      },

      buyItem: (id, rng = Math.random) => {
        const { phase, turn, teams, currentTeamIndex, duel, santa, beena } = get()
        const team = teams[currentTeamIndex]
        const def = gameConfig.shop.items.find((item) => item.id === id)
        if (!canShop(phase, turn.step) || duel || santa || beena || !team || !def) return
        const purchase = buyItem(team, def)
        if (!purchase) return
        set({
          teams: patchTeam(teams, currentTeamIndex, purchase),
          ...(id === 'beena' ? { beena: sendBeena(get(), team.id, rng) } : {}),
          turn:
            id === 'knockback'
              ? { step: 'knockback', knockback: { teamId: team.id, resume: turn } }
              : id === 'tornado'
                ? { step: 'tornado', tornado: { resume: turn } }
                : turn,
        })
      },

      rerollQuestion: (rng = Math.random) => {
        const { phase, turn, teams, currentTeamIndex, board, usedQuestionIds } = get()
        if (phase !== 'playing' || get().duel || turn.step !== 'question') return
        const tile = board[teams[currentTeamIndex].position]
        // The broken question stays in usedQuestionIds, so it does not come back.
        const pool = challengePool(tile.type, usedQuestionIds).filter(
          (candidate) => candidate.id !== turn.questionId,
        )
        if (pool.length === 0) return
        const picked = pickQuestion(pool, usedQuestionIds, rng)
        set({ usedQuestionIds: picked.usedIds, turn: { ...turn, questionId: picked.question.id } })
      },

      extendBoard: (rng = Math.random) => {
        const { phase, turn, board, duel, santa } = get()
        if (!isIdle(phase, turn.step) || duel || santa) return
        set({ board: extendBoard(board, gameConfig, rng) })
      },

      startSanta: () => {
        const { phase, turn, duel, santa } = get()
        if (!isIdle(phase, turn.step) || duel || santa) return
        set({ santa: { stage: 'intro' } })
      },

      advanceSanta: (expected) => {
        const { santa, board } = get()
        if (!santa || santa !== expected) return
        if (santa.stage === 'intro') {
          set({ board: extendBoard(board), santa: { stage: 'expanding' } })
        } else {
          set({ santa: santa.stage === 'expanding' ? { stage: 'outro' } : undefined })
        }
      },

      armSnakeTrap: (armed) => {
        if (get().phase === 'playing' && !get().duel && !get().santa) set({ snakeTrapArmed: armed })
      },
      claimFreeCosmetic: (id) => {
        const { phase, turn, teams, currentTeamIndex } = get()
        const team = teams[currentTeamIndex]
        if (
          phase !== 'playing' ||
          turn.step !== 'chance' ||
          !turn.chanceRevealed ||
          !team ||
          !gameConfig.shop.cosmetics.some((def) => def.id === id)
        )
          return
        set({
          teams: patchTeam(teams, currentTeamIndex, {
            cosmetics: [...new Set([...team.cosmetics, id])],
          }),
        })
      },

      flattenPawn: (teamId, position) => {
        const { phase, teams, board } = get()
        if (phase !== 'playing' || position < 0 || position >= board.length) return
        set({
          teams: teams.map((team) => (team.id === teamId ? { ...team, position } : team)),
        })
      },

      resetGame: () => set({ ...initialState }),
    }),
    {
      name: 'nye-game-state',
      // Version 6 tracks giant pawns independently for every team.
      version: 6,
      partialize: (state) => ({ ...state, santa: undefined }),
      // A refresh during the roll animation discards the roll; a move replays from its start.
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<GameState>), santa: undefined }
        if (merged.duel) {
          merged.duel.id ??= `${Date.now()}-${merged.duel.tileIndex}`
          merged.duel.clientTeams ??= {}
        }
        merged.bigPawnFreshTeamIds ??= []
        // Without a saved game, `persisted` is undefined.
        const saved = (persisted ?? {}) as { bigPawnTurns?: unknown; bigPawnTeamId?: string }
        if (typeof saved.bigPawnTurns === 'number') {
          merged.bigPawnTurns =
            saved.bigPawnTurns > 0 && saved.bigPawnTeamId
              ? { [saved.bigPawnTeamId]: saved.bigPawnTurns }
              : {}
        }
        // Older saves still carry the removed language setting.
        delete (merged as Record<string, unknown>).language
        if (merged.turn.step === 'rolling')
          merged.turn = { step: 'preRoll', firstRoll: merged.turn.firstRoll }
        // A question that no longer exists (regenerated data) must not leave the UI stuck.
        if (merged.turn.step === 'question' && !getChallenge(merged.turn.questionId)) {
          merged.turn = { step: 'postTile', roll: merged.turn.roll }
        }
        return merged
      },
    },
  ),
)
