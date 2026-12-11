import { describe, expect, it } from 'vitest'
import type { Tile, TileType } from '../config/types'
import { moveSnakeUnder } from './snakeTrap'

// Board of `length` music tiles with start, finish and the given snakes/ladders.
function board(length: number, jumps: Record<number, number> = {}): Tile[] {
  return Array.from({ length }, (_, index): Tile => {
    if (index === 0) return { index, type: 'start' }
    if (index === length - 1) return { index, type: 'finish' }
    const target = jumps[index]
    if (target === undefined) return { index, type: 'music' }
    return { index, type: target > index ? 'ladder' : 'snake', target }
  })
}

const retype = (tiles: Tile[], index: number, type: TileType) =>
  tiles.map((tile) => (tile.index === index ? { index, type } : tile))

describe('moveSnakeUnder', () => {
  it('moves the closest snake under the position, keeping its length', () => {
    const tiles = retype(board(30, { 12: 4, 25: 20 }), 16, 'logo')
    const moved = moveSnakeUnder(tiles, 16)!
    expect(moved[16]).toEqual({ index: 16, type: 'snake', target: 8 })
    expect(moved[12]).toEqual({ index: 12, type: 'logo' })
    expect(moved[25]).toEqual(tiles[25])
  })

  it('picks the lower snake on a tie and clamps the tail above the start', () => {
    const moved = moveSnakeUnder(board(30, { 9: 1, 13: 8 }), 11)!
    expect(moved[11]).toEqual({ index: 11, type: 'snake', target: 3 })
    expect(moved[9].target).toBeUndefined()

    expect(moveSnakeUnder(board(30, { 20: 5 }), 4)![4]).toEqual({
      index: 4,
      type: 'snake',
      target: 1,
    })
  })

  it('moves the tail down past other endpoints', () => {
    const moved = moveSnakeUnder(board(30, { 20: 15, 5: 10 }), 14)!
    expect(moved[14]).toEqual({ index: 14, type: 'snake', target: 9 })
    const blocked = moveSnakeUnder(board(30, { 20: 15, 4: 9, 3: 8 }), 14)!
    expect(blocked[14]).toEqual({ index: 14, type: 'snake', target: 7 })
  })

  it('cannot place the snake everywhere', () => {
    const tiles = board(30, { 12: 4, 6: 18 })
    expect(moveSnakeUnder(tiles, 0)).toBeUndefined()
    expect(moveSnakeUnder(tiles, 1)).toBeUndefined()
    expect(moveSnakeUnder(tiles, 29)).toBeUndefined()
    expect(moveSnakeUnder(tiles, 6)).toBeUndefined()
    expect(moveSnakeUnder(tiles, 18)).toBeUndefined()
    expect(moveSnakeUnder(board(30, { 6: 18 }), 10)).toBeUndefined()
  })
})
