import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { LAST_TILE } from '../data/board'

export interface Team {
  id: string
  name: string
  color: string
  position: number
  score: number
}

export type Phase = 'setup' | 'playing' | 'finished'

const TEAM_PRESETS = [
  { name: 'Red', color: '#e63946' },
  { name: 'Blue', color: '#4cc9f0' },
  { name: 'Green', color: '#80ed99' },
  { name: 'Yellow', color: '#ffd60a' },
  { name: 'Purple', color: '#c77dff' },
  { name: 'Orange', color: '#fb8500' },
]

export const MAX_TEAMS = TEAM_PRESETS.length

interface GameState {
  phase: Phase
  teams: Team[]
  currentTeamIndex: number
  startGame: (teamCount: number) => void
  moveCurrentTeam: (steps: number) => number
  addScore: (teamId: string, points: number) => void
  nextTurn: () => void
  resetGame: () => void
}

const initialState = {
  phase: 'setup' as Phase,
  teams: [] as Team[],
  currentTeamIndex: 0,
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...initialState,

      startGame: (teamCount) =>
        set({
          phase: 'playing',
          currentTeamIndex: 0,
          teams: TEAM_PRESETS.slice(0, teamCount).map((preset, i) => ({
            id: `team-${i + 1}`,
            ...preset,
            position: 0,
            score: 0,
          })),
        }),

      moveCurrentTeam: (steps) => {
        const { teams, currentTeamIndex } = get()
        const position = Math.min(teams[currentTeamIndex].position + steps, LAST_TILE)
        set({
          teams: teams.map((team, i) => (i === currentTeamIndex ? { ...team, position } : team)),
          phase: position === LAST_TILE ? 'finished' : 'playing',
        })
        return position
      },

      addScore: (teamId, points) =>
        set((state) => ({
          teams: state.teams.map((team) =>
            team.id === teamId ? { ...team, score: team.score + points } : team,
          ),
        })),

      nextTurn: () =>
        set((state) => ({ currentTeamIndex: (state.currentTeamIndex + 1) % state.teams.length })),

      resetGame: () => set(initialState),
    }),
    { name: 'nye-game-state', version: 1 },
  ),
)
