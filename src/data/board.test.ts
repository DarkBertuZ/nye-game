import { describe, expect, it } from 'vitest'
import { gameConfig } from '../config/game.config'
import { BOARD_COLUMNS, boardRows, tilePosition } from './board'

const TILE_COUNT = gameConfig.board.tileCount

describe('board geometry', () => {
  it('starts bottom-left and snakes upwards', () => {
    expect(tilePosition(0)).toEqual({ col: 0, row: 0 })
    expect(tilePosition(BOARD_COLUMNS - 1)).toEqual({ col: BOARD_COLUMNS - 1, row: 0 })
    expect(tilePosition(BOARD_COLUMNS)).toEqual({ col: BOARD_COLUMNS - 1, row: 1 })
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

  it('ends on the top row, also after the board grew', () => {
    expect(tilePosition(TILE_COUNT - 1).row).toBe(boardRows(TILE_COUNT) - 1)
    const grown = TILE_COUNT + BOARD_COLUMNS
    expect(boardRows(grown)).toBe(gameConfig.board.rows + 1)
    expect(tilePosition(grown - 1).row).toBe(boardRows(grown) - 1)
  })
})
