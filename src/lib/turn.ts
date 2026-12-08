import type { GameConfig, Tile, TileType, WheelSegmentDef } from '../config/types'
import type { TriviaCategory } from '../data/questions'

type Rng = () => number

export function clampPosition(position: number, lastTile: number): number {
  return Math.min(Math.max(position, 0), lastTile)
}

// New position after moving `steps` (negative = backwards), kept on the board.
export function movePosition(position: number, steps: number, lastTile: number): number {
  return clampPosition(position + steps, lastTile)
}

// Every tile a pawn steps on when moving `steps`, starting with its current tile.
export function walkPath(position: number, steps: number, lastTile: number): number[] {
  const end = movePosition(position, steps, lastTile)
  const direction = Math.sign(end - position)
  return Array.from({ length: Math.abs(end - position) + 1 }, (_, i) => position + i * direction)
}

export function rollDie(die: GameConfig['die'], rng: Rng = Math.random): number {
  return die.min + Math.floor(rng() * (die.max - die.min + 1))
}

export type Landing =
  | { kind: 'finish' }
  | { kind: 'jump'; to: number }
  | { kind: 'money'; amount: number }
  | { kind: 'question'; tileType: TileType }
  | { kind: 'none' }

const QUESTION_TILES: TileType[] = [
  'trivia-sport',
  'trivia-entertainment',
  'trivia-food',
  'trivia-world',
  'music',
  'logo',
]

// What happens when a team lands on a tile (by dice, not by a wheel).
export function resolveLanding(tile: Tile, config: GameConfig): Landing {
  if (tile.type === 'finish') return { kind: 'finish' }
  if ((tile.type === 'snake' || tile.type === 'ladder') && tile.target !== undefined) {
    return { kind: 'jump', to: tile.target }
  }
  if (tile.type === 'money') return { kind: 'money', amount: config.economy.moneyTileReward }
  if (QUESTION_TILES.includes(tile.type)) return { kind: 'question', tileType: tile.type }
  return { kind: 'none' }
}

export function triviaCategory(tileType: TileType): TriviaCategory | undefined {
  return tileType.startsWith('trivia-') ? (tileType.slice(7) as TriviaCategory) : undefined
}

export function questionPool<T extends { category: TriviaCategory }>(
  tileType: TileType,
  all: T[],
): T[] {
  const category = triviaCategory(tileType)
  return category ? all.filter((question) => question.category === category) : all
}

export type WheelKind = 'positive' | 'negative'

export interface WheelEntry {
  id: string
  def: WheelSegmentDef
  weight: number
}

// shortcut: steal-player / lose-player are left out until Phase 4 implements them.
const SUPPORTED_SEGMENTS: WheelSegmentDef['type'][] = ['move', 'money', 'bankrupt', 'nothing']

// The segments of a wheel: configured weight > 0 and an effect that is implemented.
export function wheelEntries(kind: WheelKind, config: GameConfig): WheelEntry[] {
  const weights: Partial<Record<string, number>> =
    kind === 'positive' ? config.weights.positiveWheel : config.weights.negativeWheel
  return Object.entries(weights).flatMap(([id, weight = 0]) => {
    const def = (config.wheelSegments as Record<string, WheelSegmentDef | undefined>)[id]
    return def && weight > 0 && SUPPORTED_SEGMENTS.includes(def.type) ? [{ id, def, weight }] : []
  })
}

export interface Wallet {
  position: number
  money: number
}

// Wheel results never trigger the landing tile. Money never drops below 0.
export function applyWheelEffect(def: WheelSegmentDef, wallet: Wallet, lastTile: number): Wallet {
  switch (def.type) {
    case 'move':
      return { ...wallet, position: movePosition(wallet.position, def.steps, lastTile) }
    case 'money':
      return { ...wallet, money: Math.max(0, wallet.money + def.amount) }
    case 'bankrupt':
      return { ...wallet, money: 0 }
    default:
      return wallet
  }
}

const signed = (value: number) => (value < 0 ? `−${-value}` : `+${value}`)

export function segmentLabel(
  def: WheelSegmentDef,
  currencySymbol: string,
  text: Record<WheelSegmentDef['type'], string>,
): string {
  if (def.type === 'move') return signed(def.steps)
  if (def.type === 'money') {
    return `${def.amount < 0 ? '−' : '+'}${currencySymbol}${Math.abs(def.amount)}`
  }
  return text[def.type]
}

export function segmentColor(def: WheelSegmentDef): string {
  if (def.type === 'move') return def.steps > 0 ? '#2a9d8f' : '#e63946'
  if (def.type === 'money') return def.amount > 0 ? '#52b788' : '#d62828'
  if (def.type === 'bankrupt') return '#7b2cbf'
  return '#6c757d'
}

// Random question from `pool` that was not asked yet; with none left only this pool starts over.
export function pickQuestion<T extends { id: string }>(
  pool: T[],
  usedIds: string[],
  rng: Rng = Math.random,
): { question: T; usedIds: string[] } {
  const unused = pool.filter((question) => !usedIds.includes(question.id))
  const candidates = unused.length > 0 ? unused : pool
  const question = candidates[Math.floor(rng() * candidates.length)]
  const kept =
    unused.length > 0 ? usedIds : usedIds.filter((id) => !pool.some((item) => item.id === id))
  return { question, usedIds: [...kept, question.id] }
}
