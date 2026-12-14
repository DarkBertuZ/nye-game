import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { gameConfig } from '../config/game.config'
import type { CosmeticId, EquippedCosmetics, ItemId, PawnId, Tile } from '../config/types'
import { lastTile } from '../data/board'
import { challengePool, getChallenge } from '../data/challenges'
import { drawingWords } from '../data/draw'
import type { MessageKey } from '../i18n'
import { extendBoard, generateBoard } from '../lib/board'
import { buyCosmetic, toggleCosmetic } from '../lib/shop'
import { moveSnakeUnder } from '../lib/snakeTrap'
import { transferPlayer, type Transfer } from '../lib/teams'
import {
  applyWheelEffect,
  pickQuestion,
  resolveLanding,
  rollDie,
  walkPath,
  wheelEntries,
  type WheelKind,
} from '../lib/turn'

export interface Team {
  id: string
  name: string
  color: string
  pawn: PawnId
  players: string[]
  position: number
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
  | 'chance'
  | 'positiveWheel'
  | 'negativeWheel'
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
  // apply (after a jump or wheel move, no question); `postTile`: the turn just continues.
  then: 'landing' | 'effects' | 'postTile'
  // Wait before moving (the snake trap first shows the garland crawling in).
  delayMs?: number
}

export interface Turn {
  step: TurnStep
  roll?: number
  questionId?: string
  drawCategory?: string
  drawWord?: string
  // i18n key explaining what happened on the tile / wheel (shown in postTile).
  message?: MessageKey
  // Wheel segment that was hit, for the `turn.wheelResult` message.
  segmentId?: string
  chanceCardId?: string
  chanceRevealed?: boolean
  chanceMessage?: MessageKey
  transfer?: Transfer
  // While `moving`: the board animates it and then calls completeMove.
  move?: Move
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

type TileState = Pick<
  GameState,
  'teams' | 'currentTeamIndex' | 'board' | 'usedQuestionIds' | 'usedDrawingWords'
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
    case 'chance': {
      const cards = gameConfig.chanceCards
      if (cards.length === 0) return { turn: postTile }
      const card = cards[Math.floor(rng() * cards.length)]
      return { turn: { step: 'chance', roll, chanceCardId: card.id } }
    }
    default:
      return { turn: postTile }
  }
}

interface GameState {
  phase: Phase
  board: Tile[]
  teams: Team[]
  currentTeamIndex: number
  turn: Turn
  usedQuestionIds: string[]
  usedDrawingWords: string[]
  // Companion app: the next die roll moves the closest snake under the team.
  snakeTrapArmed: boolean
  startGame: (setup: GameSetup, rng?: () => number) => void
  // preRoll -> rolling (the Die animation then calls finishRoll).
  roll: (rng?: () => number) => void
  // rolling -> moving along the rolled number of tiles.
  finishRoll: () => void
  // moving -> the destination is reached (called by the board animation).
  completeMove: (rng?: () => number) => void
  // question -> positiveWheel / negativeWheel
  answer: (correct: boolean) => void
  revealChanceCard: () => void
  dismissChanceCard: () => void
  // positiveWheel / negativeWheel -> postTile (or finished)
  applyWheelSegment: (segmentId: string, rng?: () => number) => void
  scatterTeams: (positions: number[]) => void
  // postTile -> next team's preRoll
  endTurn: () => void
  addMoney: (teamId: string, amount: number) => void
  buyCosmetic: (id: CosmeticId) => void
  toggleCosmetic: (id: CosmeticId) => void
  // Companion app: another question of the same category (for a broken one).
  rerollQuestion: (rng?: () => number) => void
  // Companion app: more tiles after the finish (see lib/board.ts).
  extendBoard: (rng?: () => number) => void
  armSnakeTrap: (armed: boolean) => void
  resetGame: () => void
}

const initialState = {
  phase: 'setup' as Phase,
  board: [] as Tile[],
  teams: [] as Team[],
  currentTeamIndex: 0,
  turn: { step: 'preRoll' } as Turn,
  usedQuestionIds: [] as string[],
  usedDrawingWords: [] as string[],
  snakeTrapArmed: false,
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...initialState,

      startGame: (setup, rng = Math.random) =>
        set({
          ...initialState,
          phase: 'playing',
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
        const { phase, turn } = get()
        if (phase !== 'playing' || turn.step !== 'preRoll') return
        set({ turn: { step: 'rolling', roll: rollDie(gameConfig.die, rng) } })
      },

      finishRoll: () => {
        const { phase, turn, teams, currentTeamIndex, board } = get()
        if (phase !== 'playing' || turn.step !== 'rolling' || turn.roll === undefined) return
        const path = walkPath(teams[currentTeamIndex].position, turn.roll, lastTile(board))
        set({
          turn: { step: 'moving', roll: turn.roll, move: { path, style: 'walk', then: 'landing' } },
        })
      },

      completeMove: (rng = Math.random) => {
        const state = get()
        const { phase, turn, currentTeamIndex } = state
        if (phase !== 'playing' || turn.step !== 'moving' || !turn.move) return
        const position = turn.move.path[turn.move.path.length - 1]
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

      answer: (correct) => {
        const { phase, turn } = get()
        const drawResult = turn.step === 'postTile' && turn.message?.startsWith('draw.')
        if (phase !== 'playing' || (turn.step !== 'question' && !drawResult)) return
        set({ turn: { step: correct ? 'positiveWheel' : 'negativeWheel', roll: turn.roll } })
      },

      revealChanceCard: () => {
        const { phase, turn, teams, currentTeamIndex } = get()
        if (phase !== 'playing' || turn.step !== 'chance' || turn.chanceRevealed) return
        const card = gameConfig.chanceCards.find(({ id }) => id === turn.chanceCardId)
        if (!card) return
        let nextTeams = teams
        let message: MessageKey
        if (card.type === 'all-money') {
          nextTeams = teams.map((team) => ({ ...team, money: team.money + card.amount }))
          message = 'chance.allMoney'
        } else {
          const current = teams[currentTeamIndex]
          const others = teams.filter((_, index) => index !== currentTeamIndex)
          if (others.length === 0) {
            set({
              turn: {
                ...turn,
                chanceRevealed: true,
                chanceMessage: card.type === 'swap-last' ? 'chance.swapLast' : 'chance.swapFirst',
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
          nextTeams = teams.map((team) => {
            if (team.id === current.id) return { ...team, position: target.position }
            if (team.id === target.id) return { ...team, position: current.position }
            return team
          })
          message = card.type === 'swap-last' ? 'chance.swapLast' : 'chance.swapFirst'
        }
        set({ teams: nextTeams, turn: { ...turn, chanceRevealed: true, chanceMessage: message } })
      },

      dismissChanceCard: () => {
        const { phase, turn } = get()
        if (phase !== 'playing' || turn.step !== 'chance' || !turn.chanceRevealed) return
        set({ turn: { step: 'postTile', roll: turn.roll, message: turn.chanceMessage } })
      },

      applyWheelSegment: (segmentId, rng = Math.random) => {
        const { phase, turn, teams, currentTeamIndex, board } = get()
        if (phase !== 'playing') return
        if (turn.step !== 'positiveWheel' && turn.step !== 'negativeWheel') return
        const kind: WheelKind = turn.step === 'positiveWheel' ? 'positive' : 'negative'
        const entry = wheelEntries(kind, gameConfig, { teams, teamIndex: currentTeamIndex }).find(
          (candidate) => candidate.id === segmentId,
        )
        if (!entry) return
        const team = teams[currentTeamIndex]
        const result: Turn = {
          step: 'postTile',
          roll: turn.roll,
          message: 'turn.wheelResult',
          segmentId,
        }
        if (entry.def.type === 'steal-player' || entry.def.type === 'lose-player') {
          const moved = transferPlayer(teams, currentTeamIndex, entry.def.type, rng)
          if (moved) {
            set({
              teams: moved.teams,
              turn: { ...result, message: 'turn.playerMoved', transfer: moved.transfer },
            })
          }
          return
        }
        // Wheel moves trigger money and snake/ladder on the destination, not questions.
        if (entry.def.type === 'move') {
          const path = walkPath(team.position, entry.def.steps, lastTile(board))
          set({
            turn: { ...result, step: 'moving', move: { path, style: 'walk', then: 'effects' } },
          })
          return
        }
        set({
          teams: patchTeam(
            teams,
            currentTeamIndex,
            applyWheelEffect(entry.def, team, lastTile(board)),
          ),
          turn: result,
        })
      },

      scatterTeams: (positions) => {
        const { phase, teams, board } = get()
        if (phase !== 'playing' || positions.length !== teams.length || board.length === 0) return
        set({
          teams: teams.map((team, index) => ({
            ...team,
            position: Math.min(Math.max(0, Math.floor(positions[index])), lastTile(board)),
          })),
        })
      },

      endTurn: () => {
        const { phase, turn, teams, currentTeamIndex } = get()
        if (phase !== 'playing' || turn.step !== 'postTile') return
        set({ currentTeamIndex: (currentTeamIndex + 1) % teams.length, turn: { step: 'preRoll' } })
      },

      // Money never drops below 0.
      addMoney: (teamId, amount) =>
        set((state) => ({
          teams: state.teams.map((team) =>
            team.id === teamId ? { ...team, money: Math.max(0, team.money + amount) } : team,
          ),
        })),

      buyCosmetic: (id) => {
        const { phase, turn, teams, currentTeamIndex } = get()
        const team = teams[currentTeamIndex]
        const def = gameConfig.shop.cosmetics.find((cosmetic) => cosmetic.id === id)
        if (!canShop(phase, turn.step) || !team || !def) return
        const purchase = buyCosmetic(team, def)
        if (purchase) set({ teams: patchTeam(teams, currentTeamIndex, purchase) })
      },

      toggleCosmetic: (id) => {
        const { phase, turn, teams, currentTeamIndex } = get()
        const team = teams[currentTeamIndex]
        const def = gameConfig.shop.cosmetics.find((cosmetic) => cosmetic.id === id)
        if (!canShop(phase, turn.step) || !team || !def) return
        const equipped = toggleCosmetic(team, def)
        if (equipped) set({ teams: patchTeam(teams, currentTeamIndex, { equipped }) })
      },

      rerollQuestion: (rng = Math.random) => {
        const { phase, turn, teams, currentTeamIndex, board, usedQuestionIds } = get()
        if (phase !== 'playing' || turn.step !== 'question') return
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
        const { phase, turn, board } = get()
        if (!isIdle(phase, turn.step)) return
        set({ board: extendBoard(board, gameConfig, rng) })
      },

      armSnakeTrap: (armed) => {
        if (get().phase === 'playing') set({ snakeTrapArmed: armed })
      },

      resetGame: () => set({ ...initialState }),
    }),
    {
      name: 'nye-game-state',
      // Version 4: question ids are namespaced ("trivia:<id>", "logo:<slug>"); older saves are dropped.
      version: 4,
      // A refresh during the roll animation discards the roll; a move replays from its start.
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<GameState>) }
        // Older saves still carry the removed language setting.
        delete (merged as Record<string, unknown>).language
        if (merged.turn.step === 'rolling') merged.turn = { step: 'preRoll' }
        // A question that no longer exists (regenerated data) must not leave the UI stuck.
        if (merged.turn.step === 'question' && !getChallenge(merged.turn.questionId)) {
          merged.turn = { step: 'postTile', roll: merged.turn.roll }
        }
        return merged
      },
    },
  ),
)
