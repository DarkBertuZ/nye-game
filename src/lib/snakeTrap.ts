import type { Tile } from '../config/types'
import { jumpEndpoints } from './board'

// Moves the snake closest to `position` so its head lies there (same length where possible).
// The old head tile gets the type of the tile at `position`. Undefined if it cannot be done.
export function moveSnakeUnder(board: Tile[], position: number): Tile[] | undefined {
  const here = board[position]
  if (!here || position <= 1 || position >= board.length - 1 || here.target !== undefined) {
    return undefined
  }
  const snakes = board.filter((tile) => tile.type === 'snake' && tile.target !== undefined)
  if (snakes.length === 0) return undefined
  const snake = snakes.reduce((best, tile) =>
    Math.abs(tile.index - position) < Math.abs(best.index - position) ? tile : best,
  )
  const others = jumpEndpoints(board.filter((tile) => tile.index !== snake.index))
  // A tile at the end of another snake or ladder would chain two jumps.
  if (others.has(position)) return undefined

  let tail = Math.max(1, position - (snake.index - snake.target!))
  while (tail >= 1 && others.has(tail)) tail--
  if (tail < 1) return undefined

  return board.map((tile): Tile => {
    if (tile.index === position) return { index: position, type: 'snake', target: tail }
    if (tile.index === snake.index) return { index: snake.index, type: here.type }
    return tile
  })
}
