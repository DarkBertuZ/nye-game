import { describe, expect, it } from 'vitest'
import { gameConfig } from '../config/game.config'
import type { GameConfig, TileType, WeightedTileType } from '../config/types'
import { extendBoard, generateBoard, jumpEndpoints, tileCounts } from './board'
import { shuffle } from './random'

// Deterministic rng (mulberry32).
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const countTypes = (types: TileType[]) =>
  types.reduce<Partial<Record<TileType, number>>>((acc, type) => {
    acc[type] = (acc[type] ?? 0) + 1
    return acc
  }, {})

describe('tileCounts', () => {
  it('adds up to the slots and follows the weights', () => {
    const weights = {
      ...gameConfig.weights.tiles,
      'trivia-sport': 2,
      'trivia-entertainment': 2,
      'trivia-food': 2,
      'trivia-world': 2,
      'trivia-geography': 2,
      music: 2,
    }
    const counts = Object.fromEntries(tileCounts(weights, 40))
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(40)
    // The draw tile shares weight 2 with the question categories.
    expect(counts['trivia-sport']).toBe(5)
    expect(counts['trivia-geography']).toBe(4)
    expect(counts.music).toBe(4)
    expect(counts.draw).toBe(4)
    expect(counts.money).toBe(3)
  })

  it('gives every type with weight > 0 at least one tile and skips weight 0', () => {
    const counts = Object.fromEntries(tileCounts({ music: 100, logo: 0.1, money: 0 }, 10))
    expect(counts).toEqual({ music: 9, logo: 1 })
  })
})

describe('shuffle', () => {
  it('keeps the same items without mutating the input', () => {
    const input = [1, 2, 3, 4, 5]
    const result = shuffle(input, seeded(1))
    expect([...result].sort()).toEqual(input)
    expect(input).toEqual([1, 2, 3, 4, 5])
  })
})

describe('generateBoard', () => {
  const board = generateBoard(gameConfig, seeded(42))

  it('has the configured number of tiles with start and finish at the ends', () => {
    expect(board).toHaveLength(gameConfig.board.tileCount)
    expect(board[0].type).toBe('start')
    expect(board[board.length - 1].type).toBe('finish')
    expect(board.map((tile) => tile.index)).toEqual(board.map((_, i) => i))
  })

  it('places snakes and ladders at the configured positions', () => {
    for (const { from, to } of gameConfig.board.snakesAndLadders) {
      expect(board[from]).toEqual({ index: from, type: to > from ? 'ladder' : 'snake', target: to })
    }
    expect(board.filter((tile) => tile.type === 'ladder')).toHaveLength(
      gameConfig.board.snakesAndLadders.filter(({ from, to }) => to > from).length,
    )
    expect(board.filter((tile) => tile.type === 'snake')).toHaveLength(
      gameConfig.board.snakesAndLadders.filter(({ from, to }) => to < from).length,
    )
  })

  it('distributes the other tiles by weight with every category present', () => {
    const counts = countTypes(board.map((tile) => tile.type))
    expect(counts.start).toBe(1)
    expect(counts.finish).toBe(1)
    const weighted = (Object.keys(gameConfig.weights.tiles) as WeightedTileType[]).filter(
      (type) => (gameConfig.weights.tiles[type] ?? 0) > 0,
    )
    for (const type of weighted) {
      expect(counts[type]).toBeGreaterThanOrEqual(1)
    }
    expect(weighted.reduce((sum, type) => sum + (counts[type] ?? 0), 0)).toBe(
      gameConfig.board.tileCount -
        2 -
        gameConfig.board.snakesAndLadders.length -
        gameConfig.board.chanceTiles.length,
    )
    for (const index of gameConfig.board.chanceTiles) expect(board[index].type).toBe('chance')
  })

  it('is deterministic for a seeded rng and differs between seeds', () => {
    expect(generateBoard(gameConfig, seeded(42))).toEqual(board)
    expect(generateBoard(gameConfig, seeded(43))).not.toEqual(board)
  })

  it('respects a custom config', () => {
    const config: GameConfig = {
      ...gameConfig,
      board: {
        tileCount: 10,
        columns: 5,
        rows: 2,
        snakesAndLadders: [{ from: 3, to: 6 }],
        chanceTiles: [5],
        ribbonAfterTiles: ['halfway'],
      },
      weights: { ...gameConfig.weights, tiles: { music: 1, logo: 1 } },
    }
    const small = generateBoard(config, seeded(1))
    expect(small).toHaveLength(10)
    expect(small[3]).toEqual({ index: 3, type: 'ladder', target: 6 })
    expect(small[5]).toEqual({ index: 5, type: 'chance' })
    expect(countTypes(small.map((tile) => tile.type))).toEqual({
      start: 1,
      finish: 1,
      ladder: 1,
      chance: 1,
      music: 3,
      logo: 3,
    })
  })
})

describe('extendBoard', () => {
  const { tiles, minJump, maxJump } = gameConfig.companion.extend
  const board = generateBoard(gameConfig, seeded(42))
  const oldLast = board.length - 1
  const jumps = (tiles: typeof board) => tiles.filter((tile) => tile.target !== undefined)

  it('moves the finish to the end and keeps the existing board', () => {
    const grown = extendBoard(board, gameConfig, seeded(1))
    expect(grown).toHaveLength(board.length + tiles)
    expect(grown.map((tile) => tile.index)).toEqual(grown.map((_, i) => i))
    expect(grown.filter((tile) => tile.type === 'finish')).toEqual([
      { index: oldLast + tiles, type: 'finish' },
    ])
    expect(grown[oldLast].target).toBeUndefined()
    for (const tile of jumps(board)) expect(grown[tile.index]).toEqual(tile)
  })

  it('adds one ladder up into and one snake down from the new tiles', () => {
    const grown = extendBoard(board, gameConfig, seeded(1))
    const added = jumps(grown).filter((tile) => board[tile.index]?.target === undefined)
    expect(added.map((tile) => tile.type).sort()).toEqual(['ladder', 'snake'])
    for (const { index, target } of added) {
      const [low, high] = [Math.min(index, target!), Math.max(index, target!)]
      expect(low).toBeGreaterThanOrEqual(1)
      expect(low).toBeLessThan(oldLast)
      expect(high).toBeGreaterThanOrEqual(oldLast)
      expect(high).toBeLessThan(oldLast + tiles)
      expect(high - low).toBeGreaterThanOrEqual(minJump)
      expect(high - low).toBeLessThanOrEqual(maxJump)
    }
  })

  it('can grow again and again with unique snake/ladder endpoints', () => {
    let grown = board
    const rng = seeded(7)
    for (let i = 0; i < 5; i++) grown = extendBoard(grown, gameConfig, rng)
    expect(grown).toHaveLength(board.length + 5 * tiles)
    expect(jumps(grown)).toHaveLength(jumps(board).length + 10)
    expect(jumpEndpoints(grown).size).toBe(jumps(grown).length * 2)
    expect(grown.filter((tile) => tile.type === 'finish')).toHaveLength(1)
  })
})
