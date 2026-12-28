import { describe, expect, it } from 'vitest'
import { gameConfig } from './game.config'
import { defineConfig } from './types'
import { validateConfig } from './validate'

describe('gameConfig', () => {
  it('is valid', () => {
    expect(validateConfig(gameConfig)).toEqual([])
  })

  it('has a wheel segment for every wheel weight key', () => {
    const keys = [
      ...Object.keys(gameConfig.weights.positiveWheel),
      ...Object.keys(gameConfig.weights.negativeWheel),
      ...Object.keys(gameConfig.weights.megaWheel),
    ]
    for (const key of keys) expect(gameConfig.wheelSegments).toHaveProperty(key)
  })

  it('has unique snake/ladder endpoints inside the board', () => {
    const endpoints = gameConfig.board.snakesAndLadders.flatMap(({ from, to }) => [from, to])
    expect(new Set(endpoints).size).toBe(endpoints.length)
    expect(endpoints.every((i) => i > 0 && i < gameConfig.board.tileCount - 1)).toBe(true)
  })

  it('has tileCount = columns * rows', () => {
    expect(gameConfig.board.tileCount).toBe(gameConfig.board.columns * gameConfig.board.rows)
  })

  it('reports problems in a broken config', () => {
    const broken = {
      ...gameConfig,
      board: {
        ...gameConfig.board,
        tileCount: 49,
        snakesAndLadders: [
          { from: 4, to: 14 },
          { from: 14, to: 60 },
        ],
      },
      weights: {
        ...gameConfig.weights,
        positiveWheel: { unknown: 1, nothing: -1, verdubbelinda: 1 },
        megaWheel: { 'steal-player': 1 },
      },
      jackpot: { base: 1000, increase: -1 },
      backgroundMusicVolume: 1.5,
    }
    const errors = validateConfig(broken)
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('tileCount'),
        expect.stringContaining('used twice'),
        expect.stringContaining('outside'),
        expect.stringContaining('"unknown"'),
        expect.stringContaining('positiveWheel does not support "verdubbelinda"'),
        expect.stringContaining('megaWheel does not support "steal-player"'),
        expect.stringContaining('weights must be'),
        expect.stringContaining('jackpot'),
        expect.stringContaining('backgroundMusicVolume'),
      ]),
    )
  })

  it('rejects weight keys without a segment at compile time', () => {
    defineConfig({
      ...gameConfig,
      // @ts-expect-error "unknown" is not a key of wheelSegments
      weights: { ...gameConfig.weights, positiveWheel: { unknown: 1 } },
    })
  })
})
