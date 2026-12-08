import { describe, expect, it } from 'vitest'
import { BOARD_COLUMNS, BOARD_ROWS, LAST_TILE, TILE_COUNT, tilePosition } from './board'

describe('board geometry', () => {
  it('starts bottom-left and snakes upwards', () => {
    expect(tilePosition(0)).toEqual({ col: 0, row: BOARD_ROWS - 1 })
    expect(tilePosition(BOARD_COLUMNS - 1)).toEqual({ col: BOARD_COLUMNS - 1, row: BOARD_ROWS - 1 })
    expect(tilePosition(BOARD_COLUMNS)).toEqual({ col: BOARD_COLUMNS - 1, row: BOARD_ROWS - 2 })
  })

  it('places every tile on a unique cell', () => {
    const cells = new Set(
      Array.from({ length: TILE_COUNT }, (_, i) => {
        const { col, row } = tilePosition(i)
        return `${col},${row}`
      }),
    )
    expect(cells.size).toBe(TILE_COUNT)
  })

  it('ends on the top row', () => {
    expect(tilePosition(LAST_TILE).row).toBe(0)
  })
})
