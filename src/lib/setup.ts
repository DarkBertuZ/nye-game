import type { MessageKey } from '../i18n'
import { shuffle } from './random'

export const TEAM_PRESETS: { colorKey: MessageKey; color: string }[] = [
  { colorKey: 'color.red', color: '#e63946' },
  { colorKey: 'color.blue', color: '#4cc9f0' },
  { colorKey: 'color.green', color: '#80ed99' },
  { colorKey: 'color.yellow', color: '#ffd60a' },
  { colorKey: 'color.purple', color: '#c77dff' },
  { colorKey: 'color.orange', color: '#fb8500' },
]

// More teams no longer fit in the sidebar.
export const MAX_TEAMS = 4
export const MIN_TEAMS = 2
export const MIN_PLAYERS = 2
// Longer names are cut off in the in-game team list.
export const MAX_TEAM_NAME_LENGTH = 16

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
  const teams: string[][] = Array.from({ length: teamCount }, () => [])
  shuffle(players, rng).forEach((player, i) => teams[i % teamCount].push(player))
  return teams
}

// Turn order: the starter first, the others follow in the original (clockwise) order.
export function rotateToStarter<T>(items: T[], starterIndex: number): T[] {
  return [...items.slice(starterIndex), ...items.slice(0, starterIndex)]
}

export interface DealtPlayer {
  player: string
  team: number
}

// Order in which the (already distributed) players are revealed.
export function dealOrder(groups: string[][], rng: () => number = Math.random): DealtPlayer[] {
  return shuffle(
    groups.flatMap((players, team) => players.map((player) => ({ player, team }))),
    rng,
  )
}

export interface DrawHop {
  // Milliseconds after the player's draw started.
  at: number
  // Team under the spotlight.
  highlight: number
}

// The spotlight hops `rounds` full rounds over the teams, then on to the player's team,
// slowing down; the last hop lands on that team.
export function playerTimeline(
  team: number,
  teamCount: number,
  timing: { hopMs: number; rounds: number },
): DrawHop[] {
  const hops = timing.rounds * teamCount + team
  const frames: DrawHop[] = []
  let at = 0
  for (let hop = 0; hop <= hops; hop++) {
    frames.push({ at, highlight: hop % teamCount })
    at += timing.hopMs * (1 + 3 * (hop / hops) ** 2)
  }
  return frames
}
