import { gameConfig } from '../config/game.config'

// Board geometry only; the tile types are generated per game (lib/board.ts).
export const BOARD_COLUMNS = gameConfig.board.columns

// The board can grow during the game (companion app), so the finish is always the last tile.
export const lastTile = (board: readonly unknown[]) => board.length - 1

export const boardRows = (tileCount: number) => Math.ceil(tileCount / BOARD_COLUMNS)

// Serpentine path starting bottom-left, like a goose / chutes and ladders board.
// `row` counts from the bottom, so added rows do not move the existing tiles.
export function tilePosition(index: number): { col: number; row: number } {
  const row = Math.floor(index / BOARD_COLUMNS)
  const offset = index % BOARD_COLUMNS
  const col = row % 2 === 0 ? offset : BOARD_COLUMNS - 1 - offset
  return { col, row }
}

// Tile one board row below `index`, preserving its visual column on the serpentine path.
export function tileBelow(index: number, tileCount: number): number {
  const { col, row } = tilePosition(index)
  if (row === 0) return index
  const belowRow = row - 1
  const offset = belowRow % 2 === 0 ? col : BOARD_COLUMNS - 1 - col
  const below = belowRow * BOARD_COLUMNS + offset
  return below < tileCount ? below : index
}
