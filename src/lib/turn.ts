import type { GameConfig, Tile, TileType, WheelSegmentDef } from '../config/types'
import type { TriviaCategory } from '../data/questions'
import type { MessageKey, Params } from '../i18n'
import { canTransfer, type TransferContext } from './teams'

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

// Finish-line ribbon between tile `after` and the next one.
export interface Ribbon {
  after: number
  broken: boolean
}

// The tiles after which the configured ribbons hang.
export const ribbonTiles = ({ ribbonAfterTiles, tileCount }: GameConfig['board']): number[] =>
  ribbonAfterTiles.map((tile) => (tile === 'halfway' ? Math.floor(tileCount / 2) - 1 : tile))

// Whole ribbons between two tiles of a move, in either direction.
export const crossedRibbons = (from: number, to: number, ribbons: Ribbon[]): Ribbon[] =>
  ribbons.filter(({ after, broken }) => !broken && from <= after !== to <= after)

export function rollDie(die: GameConfig['die'], rng: Rng = Math.random): number {
  return die.min + Math.floor(rng() * (die.max - die.min + 1))
}

export type Landing =
  | { kind: 'finish' }
  | { kind: 'jump'; to: number }
  | { kind: 'money'; amount: number }
  | { kind: 'draw' }
  | { kind: '30seconds' }
  | { kind: 'chance' }
  | { kind: 'question'; tileType: TileType }
  | { kind: 'none' }

const QUESTION_TILES: TileType[] = [
  'trivia-sport',
  'trivia-entertainment',
  'trivia-food',
  'trivia-world',
  'trivia-geography',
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
  if (tile.type === 'draw') return { kind: 'draw' }
  if (tile.type === '30seconds') return { kind: '30seconds' }
  if (tile.type === 'chance') return { kind: 'chance' }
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

export type WheelKind = 'positive' | 'negative' | 'mega'

export interface WheelEntry {
  id: string
  def: WheelSegmentDef
  weight: number
}

export function wheelEntries(
  kind: WheelKind,
  config: GameConfig,
  context?: TransferContext,
): WheelEntry[] {
  const weights: Partial<Record<string, number>> = config.weights[`${kind}Wheel`]
  return Object.entries(weights).flatMap(([id, weight = 0]) => {
    const def = (config.wheelSegments as Record<string, WheelSegmentDef | undefined>)[id]
    if (!def || weight <= 0) return []
    if (def.type === 'steal-player' || def.type === 'lose-player') {
      if (!context || !canTransfer(context, def.type)) return []
    }
    return [{ id, def, weight }]
  })
}

function doubleSegment(def: WheelSegmentDef): WheelSegmentDef {
  if (def.type === 'move') return { ...def, steps: def.steps * 2 }
  if (def.type === 'money') return { ...def, amount: def.amount * 2 }
  return def
}

// The upgraded wheel offers no second upgrade.
export function megaWheelEntries(config: GameConfig, upgraded = false): WheelEntry[] {
  const entries = wheelEntries('mega', config)
  if (!upgraded) return entries
  return entries
    .filter(({ def }) => def.type !== 'wheel-upgrade')
    .map((entry) => ({ ...entry, def: doubleSegment(entry.def) }))
}

// The jackpot after a spin; only wheels that offer the jackpot make it grow.
export function spinJackpot(
  entries: WheelEntry[],
  hit: WheelEntry,
  jackpot: number,
  config: GameConfig,
): { jackpot: number; jackpotWon?: number } {
  if (hit.def.type === 'jackpot') return { jackpot: config.jackpot.base, jackpotWon: jackpot }
  const offered = entries.some(({ def }) => def.type === 'jackpot')
  return { jackpot: offered ? jackpot + config.jackpot.increase : jackpot }
}

export interface Wallet {
  position: number
  money: number
}

// The store runs money and snake/ladder on the tile a wheel move lands on. Money never drops below 0.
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

// Whether the segment would cost the team tiles or money it actually has.
export function isSetback(def: WheelSegmentDef, { position, money }: Wallet): boolean {
  if (def.type === 'move') return def.steps < 0 && position > 0
  if (def.type === 'money') return def.amount < 0 && money > 0
  return def.type === 'bankrupt' && money > 0
}

export function segmentLabelKey(
  def: WheelSegmentDef,
  currencySymbol: string,
  jackpot: number,
): { key: MessageKey; params?: Params } {
  switch (def.type) {
    case 'move':
      return {
        key: def.steps < 0 ? 'wheel.moveBack' : 'wheel.moveForward',
        params: { steps: Math.abs(def.steps) },
      }
    case 'money':
      return {
        key: def.amount < 0 ? 'wheel.moneyLoss' : 'wheel.moneyGain',
        params: { symbol: currencySymbol, amount: Math.abs(def.amount) },
      }
    case 'bankrupt':
      return { key: 'wheel.bankrupt' }
    case 'nothing':
      return { key: 'wheel.nothing' }
    case 'steal-player':
      return { key: 'wheel.stealPlayer' }
    case 'lose-player':
      return { key: 'wheel.losePlayer' }
    case 'tornado':
      return { key: 'wheel.tornado' }
    case 'jackpot':
      return { key: 'wheel.jackpot', params: { symbol: currencySymbol, amount: jackpot } }
    case 'wheel-upgrade':
      return { key: 'wheel.upgrade' }
    case 'verdubbelinda':
      return { key: 'wheel.verdubbelinda' }
    case 'beena':
      return { key: 'wheel.beena' }
    case 'knockback':
      return { key: 'item.knockback.info' }
    case 'shield':
      return { key: 'item.shield' }
  }
}

export function segmentColor(def: WheelSegmentDef): string {
  if (def.type === 'move') return def.steps > 0 ? '#2a9d8f' : '#e63946'
  if (def.type === 'money') return def.amount > 0 ? '#52b788' : '#d62828'
  if (def.type === 'bankrupt') return '#7b2cbf'
  if (def.type === 'tornado') return '#3867d6'
  if (def.type === 'knockback') return '#c91e50'
  if (def.type === 'shield') return '#4cc9f0'
  if (def.type === 'jackpot') return '#b8860b'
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
