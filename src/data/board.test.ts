import { describe, expect, it } from 'vitest'
import { BOARD_COLUMNS, BOARD_ROWS, LAST_TILE, tilePosition, tiles } from './board'

describe('board', () => {
  it('starts bottom-left and snakes upwards', () => {
    expect(tilePosition(0)).toEqual({ col: 0, row: BOARD_ROWS - 1 })
    expect(tilePosition(BOARD_COLUMNS - 1)).toEqual({ col: BOARD_COLUMNS - 1, row: BOARD_ROWS - 1 })
    expect(tilePosition(BOARD_COLUMNS)).toEqual({ col: BOARD_COLUMNS - 1, row: BOARD_ROWS - 2 })
  })

  it('places every tile on a unique cell', () => {
    const cells = new Set(tiles.map((tile) => `${tile.col},${tile.row}`))
    expect(cells.size).toBe(tiles.length)
  })

  it('has a start and finish tile', () => {
    expect(tiles[0].kind).toBe('start')
    expect(tiles[LAST_TILE].kind).toBe('finish')
  })
})
