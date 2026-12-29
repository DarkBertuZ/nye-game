// Shared by the relay (Node, server/) and both pages, so this file has no imports.

// On the game port: commands for the TV. On the companion port: status for the phone.
export const EVENTS_PATH = '/api/companion/events'
// Game port only: the TV posts a snapshot of the game.
export const STATE_PATH = '/api/companion/state'
// Companion port only: the phone posts a command.
export const COMMAND_PATH = '/api/companion/command'

export const MAX_MONEY_CHANGE = 100_000
// Room for 30 seconds of drawing on a 120 Hz phone; the relay's STATE_LIMIT must be larger.
export const MAX_DRAWING_LENGTH = 60_000

export type CompanionCommand =
  | { type: 'rerollQuestion' }
  | { type: 'fakeBankrupt' }
  | { type: 'addMoney'; teamId: string; amount: number }
  | { type: 'extendBoard' }
  | { type: 'armSnakeTrap'; armed: boolean }
  | { type: 'startDrawing' }
  | { type: 'drawing'; strokes: string }
  | { type: 'clearDrawing' }
  | { type: 'finishDrawing'; correct: boolean }
  | { type: 'start30Seconds' }
  | { type: 'viking' }
  | { type: 'thief' }
  | { type: 'megaWheelDemo' }
  | { type: 'verdubbelinda' }
  | { type: 'shield' }
  | { type: 'knockback' }
  | { type: 'skipSong'; direction: 'next' | 'previous' }
  | { type: 'changeMusicVolume'; direction: 'up' | 'down' }
  | { type: 'muteMusic'; muted: boolean }
  | { type: 'resetGame' }
  | { type: 'joinDuelTeam'; clientId: string; teamId: string }
  | { type: 'submitDuelAnswer'; clientId: string; teamId: string; answer: number }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function parseCommand(input: unknown): CompanionCommand | undefined {
  if (!isRecord(input)) return undefined
  switch (input.type) {
    case 'rerollQuestion':
    case 'fakeBankrupt':
    case 'extendBoard':
    case 'startDrawing':
    case 'clearDrawing':
    case 'viking':
    case 'thief':
    case 'megaWheelDemo':
    case 'verdubbelinda':
    case 'shield':
    case 'knockback':
    case 'start30Seconds':
    case 'resetGame':
      return { type: input.type }
    case 'skipSong':
      return input.direction === 'next' || input.direction === 'previous'
        ? { type: 'skipSong', direction: input.direction }
        : undefined
    case 'changeMusicVolume':
      return input.direction === 'up' || input.direction === 'down'
        ? { type: 'changeMusicVolume', direction: input.direction }
        : undefined
    case 'muteMusic':
      return typeof input.muted === 'boolean'
        ? { type: 'muteMusic', muted: input.muted }
        : undefined
    case 'joinDuelTeam':
      return typeof input.clientId === 'string' &&
        input.clientId.length > 0 &&
        input.clientId.length <= 96 &&
        typeof input.teamId === 'string' &&
        input.teamId.length > 0 &&
        input.teamId.length <= 64
        ? { type: 'joinDuelTeam', clientId: input.clientId, teamId: input.teamId }
        : undefined
    case 'submitDuelAnswer':
      return typeof input.clientId === 'string' &&
        input.clientId.length > 0 &&
        input.clientId.length <= 96 &&
        typeof input.teamId === 'string' &&
        input.teamId.length > 0 &&
        input.teamId.length <= 64 &&
        typeof input.answer === 'number' &&
        Number.isSafeInteger(input.answer) &&
        input.answer >= 0 &&
        input.answer <= 1_000_000_000
        ? {
            type: 'submitDuelAnswer',
            clientId: input.clientId,
            teamId: input.teamId,
            answer: input.answer,
          }
        : undefined
    case 'drawing':
      return typeof input.strokes === 'string' && input.strokes.length <= 40
        ? { type: 'drawing', strokes: input.strokes }
        : undefined
    case 'finishDrawing':
      return typeof input.correct === 'boolean'
        ? { type: 'finishDrawing', correct: input.correct }
        : undefined
    case 'addMoney': {
      const { teamId, amount } = input
      if (typeof teamId !== 'string' || teamId.length === 0 || teamId.length > 64) return undefined
      if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount === 0) {
        return undefined
      }
      if (Math.abs(amount) > MAX_MONEY_CHANGE) return undefined
      return { type: 'addMoney', teamId, amount }
    }
    case 'armSnakeTrap':
      return typeof input.armed === 'boolean'
        ? { type: 'armSnakeTrap', armed: input.armed }
        : undefined
    default:
      return undefined
  }
}
