import type { MessageKey } from '../i18n'

export const TEAM_PRESETS: { colorKey: MessageKey; color: string }[] = [
  { colorKey: 'color.red', color: '#e63946' },
  { colorKey: 'color.blue', color: '#4cc9f0' },
  { colorKey: 'color.green', color: '#80ed99' },
  { colorKey: 'color.yellow', color: '#ffd60a' },
  { colorKey: 'color.purple', color: '#c77dff' },
  { colorKey: 'color.orange', color: '#fb8500' },
]

export const MAX_TEAMS = TEAM_PRESETS.length
export const MIN_TEAMS = 2
export const MIN_PLAYERS = 2

// Highest selectable team count: every team needs at least one player.
export function maxTeamCount(playerCount: number): number {
  return Math.max(MIN_TEAMS, Math.min(MAX_TEAMS, playerCount))
}

// About two players per team, within the allowed range (7 players -> 3 teams).
export function defaultTeamCount(playerCount: number): number {
  return Math.min(Math.max(Math.floor(playerCount / 2), MIN_TEAMS), maxTeamCount(playerCount))
}

// Shuffles the players and deals them over the teams, so team sizes differ at most 1.
export function distributePlayers(
  players: string[],
  teamCount: number,
  rng: () => number = Math.random,
): string[][] {
  const shuffled = [...players]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  const teams: string[][] = Array.from({ length: teamCount }, () => [])
  shuffled.forEach((player, i) => teams[i % teamCount].push(player))
  return teams
}

// Turn order: the starter first, the others follow in the original (clockwise) order.
export function rotateToStarter<T>(items: T[], starterIndex: number): T[] {
  return [...items.slice(starterIndex), ...items.slice(0, starterIndex)]
}
