import { gameConfig } from '../config/game.config'

// Board geometry only; the tile types are generated per game (lib/board.ts).
export const BOARD_COLUMNS = gameConfig.board.columns
export const BOARD_ROWS = gameConfig.board.rows
export const TILE_COUNT = gameConfig.board.tileCount
export const LAST_TILE = TILE_COUNT - 1

// Serpentine path starting bottom-left, like a goose / chutes and ladders board.
export function tilePosition(index: number): { col: number; row: number } {
  const rowFromBottom = Math.floor(index / BOARD_COLUMNS)
  const offset = index % BOARD_COLUMNS
  const col = rowFromBottom % 2 === 0 ? offset : BOARD_COLUMNS - 1 - offset
  return { col, row: BOARD_ROWS - 1 - rowFromBottom }
}
