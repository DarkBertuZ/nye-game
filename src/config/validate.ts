import { ribbonTiles } from '../lib/turn'
import type { GameConfig } from './types'

// Returns a list of human-readable problems; empty means the config is valid.
export function validateConfig(config: GameConfig): string[] {
  const errors: string[] = []
  const { board, weights, wheelSegments } = config

  if (board.tileCount !== board.columns * board.rows) {
    errors.push(`tileCount ${board.tileCount} != columns * rows`)
  }

  const used = new Set<number>()
  for (const { from, to } of board.snakesAndLadders) {
    for (const index of [from, to]) {
      if (!Number.isInteger(index) || index <= 0 || index >= board.tileCount - 1) {
        errors.push(`snake/ladder endpoint ${index} outside 1..${board.tileCount - 2}`)
      }
      if (used.has(index)) errors.push(`snake/ladder endpoint ${index} used twice`)
      used.add(index)
    }
    if (from === to) errors.push(`snake/ladder ${from} points to itself`)
  }

  const chanceTiles = new Set<number>()
  for (const index of board.chanceTiles) {
    if (!Number.isInteger(index) || index <= 0 || index >= board.tileCount - 1) {
      errors.push(`chance tile ${index} outside 1..${board.tileCount - 2}`)
    }
    if (chanceTiles.has(index)) errors.push(`chance tile ${index} used twice`)
    if (used.has(index)) errors.push(`chance tile ${index} overlaps a snake/ladder endpoint`)
    chanceTiles.add(index)
  }

  const ribbons = new Set<number>()
  for (const index of ribbonTiles(board)) {
    if (!Number.isInteger(index) || index < 0 || index > board.tileCount - 2) {
      errors.push(`ribbon after tile ${index} outside 0..${board.tileCount - 2}`)
    }
    if (ribbons.has(index)) errors.push(`ribbon after tile ${index} used twice`)
    ribbons.add(index)
  }

  for (const wheel of ['positiveWheel', 'negativeWheel', 'megaWheel'] as const) {
    const unsupported =
      wheel === 'megaWheel'
        ? ['steal-player', 'lose-player']
        : ['wheel-upgrade', 'verdubbelinda', 'beena', 'knockback']
    for (const key of Object.keys(weights[wheel])) {
      if (!(key in wheelSegments)) errors.push(`${wheel} weight "${key}" has no wheelSegment`)
      else if (unsupported.includes(wheelSegments[key].type)) {
        errors.push(`${wheel} does not support "${key}"`)
      }
    }
  }

  const allWeights: (number | undefined)[] = [
    ...Object.values(weights.tiles),
    ...Object.values(weights.chanceCards),
    ...Object.values(weights.positiveWheel),
    ...Object.values(weights.negativeWheel),
    ...Object.values(weights.megaWheel),
    ...Object.values(weights.musicVariants),
  ]
  if (
    allWeights.some((weight) => weight !== undefined && (weight < 0 || !Number.isFinite(weight)))
  ) {
    errors.push('weights must be finite and >= 0')
  }
  if (Object.values(weights.musicVariants).every((weight) => weight === 0)) {
    errors.push('music variant weights must have a positive total')
  }

  if (Object.values(config.jackpot).some((amount) => !Number.isFinite(amount) || amount < 0)) {
    errors.push('jackpot base and increase must be finite and >= 0')
  }

  if (!(config.backgroundMusicVolume >= 0 && config.backgroundMusicVolume <= 1)) {
    errors.push('backgroundMusicVolume must be between 0 and 1')
  }

  return errors
}
