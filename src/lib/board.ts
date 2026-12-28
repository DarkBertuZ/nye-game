import { gameConfig } from '../config/game.config'
import type { GameConfig, Tile, WeightedTileType } from '../config/types'
import { shuffle } from './random'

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

// Start, finish, chance, snake and ladder tiles are fixed; the rest is a shuffled bag.
export function generateBoard(config: GameConfig = gameConfig, rng: Rng = Math.random): Tile[] {
  const { tileCount, snakesAndLadders, chanceTiles } = config.board
  const fixed = new Map<number, Tile>()
  fixed.set(0, { index: 0, type: 'start' })
  fixed.set(tileCount - 1, { index: tileCount - 1, type: 'finish' })
  for (const index of chanceTiles) fixed.set(index, { index, type: 'chance' })
  for (const { from, to } of snakesAndLadders) {
    fixed.set(from, { index: from, type: to > from ? 'ladder' : 'snake', target: to })
  }

  const bag = weightedBag(config, tileCount - fixed.size, rng)
  let next = 0
  return Array.from(
    { length: tileCount },
    (_, index): Tile => fixed.get(index) ?? { index, type: bag[next++] },
  )
}

function weightedBag(config: GameConfig, slots: number, rng: Rng): WeightedTileType[] {
  return shuffle(
    tileCounts(config.weights.tiles, slots).flatMap(([type, count]) =>
      Array<WeightedTileType>(count).fill(type),
    ),
    rng,
  )
}

// Every tile that is the start or end of a snake or ladder.
export const jumpEndpoints = (board: Tile[]) =>
  new Set(board.flatMap((tile) => (tile.target === undefined ? [] : [tile.index, tile.target])))

// Adds `companion.extend.tiles` tiles after the finish: the old finish becomes a normal tile,
// the finish moves to the end, and new ladders and snakes connect the new tiles to the old ones.
export function extendBoard(
  board: Tile[],
  config: GameConfig = gameConfig,
  rng: Rng = Math.random,
): Tile[] {
  const { tiles, ladders, snakes, minJump, maxJump } = config.companion.extend
  const oldLast = board.length - 1
  const last = oldLast + tiles
  const bag = weightedBag(config, tiles, rng)
  const next: Tile[] = [
    ...board.slice(0, oldLast),
    ...bag.map((type, i): Tile => ({ index: oldLast + i, type })),
    { index: last, type: 'finish' },
  ]

  const used = jumpEndpoints(next)
  // One end on a new tile, the other on an old one (never the start).
  const options = () => {
    const pairs: [low: number, high: number][] = []
    for (let high = oldLast; high < last; high++) {
      for (let length = minJump; length <= maxJump; length++) {
        const low = high - length
        if (low >= 1 && low < oldLast && !used.has(low) && !used.has(high)) pairs.push([low, high])
      }
    }
    return pairs
  }
  const kinds = [
    ...Array<'ladder'>(ladders).fill('ladder'),
    ...Array<'snake'>(snakes).fill('snake'),
  ]
  for (const type of kinds) {
    const pairs = options()
    if (pairs.length === 0) break
    const [low, high] = pairs[Math.floor(rng() * pairs.length)]
    const [from, to] = type === 'ladder' ? [low, high] : [high, low]
    next[from] = { index: from, type, target: to }
    used.add(low)
    used.add(high)
  }
  return next
}
