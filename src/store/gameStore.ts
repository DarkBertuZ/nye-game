import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { gameConfig } from '../config/game.config'
import type { CosmeticId, CosmeticSlot, ItemId, Tile } from '../config/types'
import { LAST_TILE } from '../data/board'
import { challengePool, getChallenge } from '../data/challenges'
import { DEFAULT_LOCALE, type Locale, type MessageKey } from '../i18n'
import { generateBoard } from '../lib/board'
import {
  applyWheelEffect,
  movePosition,
  pickQuestion,
  resolveLanding,
  rollDie,
  wheelEntries,
  type WheelKind,
} from '../lib/turn'

export interface Team {
  id: string
  name: string
  color: string
  players: string[]
  position: number
  money: number
  inventory: Partial<Record<ItemId, number>>
  cosmetics: CosmeticId[]
  equipped: Partial<Record<CosmeticSlot, CosmeticId>>
}

export type Phase = 'setup' | 'playing' | 'finished'

export type TurnStep =
  | 'preRoll'
  | 'rolling'
  | 'rolled'
  | 'moving'
  | 'question'
  | 'positiveWheel'
  | 'negativeWheel'
  | 'postTile'

export interface Turn {
  step: TurnStep
  roll?: number
  questionId?: string
  // i18n key explaining what happened on the tile / wheel (shown in postTile).
  message?: MessageKey
  // Wheel segment that was hit, for the `turn.wheelResult` message.
  segmentId?: string
}

// A team as configured on the setup screen.
export interface TeamSetup {
  name: string
  color: string
  players: string[]
}

export interface GameSetup {
  // In turn order: the team that starts is first.
  teams: TeamSetup[]
}

const patchTeam = (teams: Team[], index: number, patch: Partial<Team>): Team[] =>
  teams.map((team, i) => (i === index ? { ...team, ...patch } : team))

interface GameState {
  phase: Phase
  language: Locale
  board: Tile[]
  teams: Team[]
  currentTeamIndex: number
  turn: Turn
  usedQuestionIds: string[]
  setLanguage: (language: Locale) => void
  startGame: (setup: GameSetup, rng?: () => number) => void
  // preRoll -> rolling (the Die animation then calls finishRoll).
  roll: (rng?: () => number) => void
  // rolling -> moves the team and resolves the landing tile.
  finishRoll: (rng?: () => number) => void
  // question -> positiveWheel / negativeWheel
  answer: (correct: boolean) => void
  // positiveWheel / negativeWheel -> postTile (or finished)
  applyWheelSegment: (segmentId: string) => void
  // postTile -> next team's preRoll
  endTurn: () => void
  addMoney: (teamId: string, amount: number) => void
  resetGame: () => void
}

const initialState = {
  phase: 'setup' as Phase,
  board: [] as Tile[],
  teams: [] as Team[],
  currentTeamIndex: 0,
  turn: { step: 'preRoll' } as Turn,
  usedQuestionIds: [] as string[],
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...initialState,
      language: DEFAULT_LOCALE,

      setLanguage: (language) => set({ language }),

      startGame: (setup, rng = Math.random) =>
        set({
          ...initialState,
          phase: 'playing',
          board: generateBoard(gameConfig, rng),
          teams: setup.teams.map((team, i) => ({
            id: `team-${i + 1}`,
            name: team.name,
            color: team.color,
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

      finishRoll: (rng = Math.random) => {
        const { phase, turn, teams, currentTeamIndex, board, usedQuestionIds } = get()
        if (phase !== 'playing' || turn.step !== 'rolling' || turn.roll === undefined) return
        const team = teams[currentTeamIndex]
        let position = movePosition(team.position, turn.roll, LAST_TILE)
        let money = team.money
        let nextTurn: Turn = { step: 'postTile', roll: turn.roll }
        let nextPhase: Phase = 'playing'
        let used = usedQuestionIds

        const tile = board[position]
        const landing = resolveLanding(tile, gameConfig)
        if (landing.kind === 'finish') nextPhase = 'finished'
        else if (landing.kind === 'jump') {
          position = landing.to
          nextTurn.message = tile.type === 'ladder' ? 'turn.ladder' : 'turn.snake'
        } else if (landing.kind === 'money') {
          money += landing.amount
          nextTurn.message = 'turn.money'
        } else if (landing.kind === 'question') {
          const picked = pickQuestion(challengePool(landing.tileType), usedQuestionIds, rng)
          used = picked.usedIds
          nextTurn = { step: 'question', roll: turn.roll, questionId: picked.question.id }
        }

        set({
          phase: nextPhase,
          teams: patchTeam(teams, currentTeamIndex, { position, money }),
          turn: nextTurn,
          usedQuestionIds: used,
        })
      },

      answer: (correct) => {
        const { phase, turn } = get()
        if (phase !== 'playing' || turn.step !== 'question') return
        set({ turn: { step: correct ? 'positiveWheel' : 'negativeWheel', roll: turn.roll } })
      },

      applyWheelSegment: (segmentId) => {
        const { phase, turn, teams, currentTeamIndex } = get()
        if (phase !== 'playing') return
        if (turn.step !== 'positiveWheel' && turn.step !== 'negativeWheel') return
        const kind: WheelKind = turn.step === 'positiveWheel' ? 'positive' : 'negative'
        const entry = wheelEntries(kind, gameConfig).find((candidate) => candidate.id === segmentId)
        if (!entry) return
        const result = applyWheelEffect(entry.def, teams[currentTeamIndex], LAST_TILE)
        set({
          phase: result.position === LAST_TILE ? 'finished' : 'playing',
          teams: patchTeam(teams, currentTeamIndex, result),
          turn: { step: 'postTile', roll: turn.roll, message: 'turn.wheelResult', segmentId },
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

      resetGame: () => set({ ...initialState }),
    }),
    {
      name: 'nye-game-state',
      // Version 3: question ids changed from "sample-N" to "trivia:<id>"; older saves are dropped.
      version: 3,
      // A refresh during the roll animation discards the roll.
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<GameState>) }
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
