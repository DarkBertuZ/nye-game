export const BOARD_COLUMNS = 8
export const BOARD_ROWS = 5
export const TILE_COUNT = BOARD_COLUMNS * BOARD_ROWS
export const LAST_TILE = TILE_COUNT - 1

export type TileKind = 'start' | 'normal' | 'question' | 'finish'

export interface Tile {
  index: number
  col: number
  row: number
  kind: TileKind
}

// Serpentine path starting bottom-left, like a goose / chutes and ladders board.
export function tilePosition(index: number): { col: number; row: number } {
  const rowFromBottom = Math.floor(index / BOARD_COLUMNS)
  const offset = index % BOARD_COLUMNS
  const col = rowFromBottom % 2 === 0 ? offset : BOARD_COLUMNS - 1 - offset
  return { col, row: BOARD_ROWS - 1 - rowFromBottom }
}

function tileKind(index: number): TileKind {
  if (index === 0) return 'start'
  if (index === LAST_TILE) return 'finish'
  return index % 3 === 0 ? 'question' : 'normal'
}

export const tiles: Tile[] = Array.from({ length: TILE_COUNT }, (_, index) => ({
  index,
  ...tilePosition(index),
  kind: tileKind(index),
}))
