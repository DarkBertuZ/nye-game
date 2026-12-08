import { gameConfig } from '../config/game.config'
import type { GameConfig, Tile, WeightedTileType } from '../config/types'

type Rng = () => number

// Largest-remainder rounding: counts are proportional to the weights and add up to
// `slots`. Every type with weight > 0 gets at least one tile (if there are enough slots).
export function tileCounts(
  weights: GameConfig['weights']['tiles'],
  slots: number,
): [WeightedTileType, number][] {
  const entries = (Object.entries(weights) as [WeightedTileType, number][]).filter(
    ([, weight]) => weight > 0,
  )
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0)
  if (entries.length === 0 || slots <= 0) return []

  const exact = entries.map(([, weight]) => (weight / total) * slots)
  const counts = exact.map(Math.floor)
  let remaining = slots - counts.reduce((sum, count) => sum + count, 0)
  const byRemainder = exact
    .map((value, i) => ({ i, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.i - b.i)
  for (const { i } of byRemainder) {
    if (remaining <= 0) break
    counts[i]++
    remaining--
  }

  for (let i = 0; i < counts.length; i++) {
    if (counts[i] > 0) continue
    const donor = counts.indexOf(Math.max(...counts))
    if (counts[donor] <= 1) break
    counts[donor]--
    counts[i]++
  }

  return entries.map(([type], i) => [type, counts[i]])
}

// Fisher-Yates; returns a new array.
export function shuffle<T>(items: T[], rng: Rng = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

// Start, finish and the snake/ladder tiles are fixed; the rest is a shuffled bag.
export function generateBoard(config: GameConfig = gameConfig, rng: Rng = Math.random): Tile[] {
  const { tileCount, snakesAndLadders } = config.board
  const fixed = new Map<number, Tile>()
  fixed.set(0, { index: 0, type: 'start' })
  fixed.set(tileCount - 1, { index: tileCount - 1, type: 'finish' })
  for (const { from, to } of snakesAndLadders) {
    fixed.set(from, { index: from, type: to > from ? 'ladder' : 'snake', target: to })
  }

  const bag = shuffle(
    tileCounts(config.weights.tiles, tileCount - fixed.size).flatMap(([type, count]) =>
      Array<WeightedTileType>(count).fill(type),
    ),
    rng,
  )
  let next = 0
  return Array.from(
    { length: tileCount },
    (_, index): Tile => fixed.get(index) ?? { index, type: bag[next++] },
  )
}
