import { motion } from 'motion/react'
import { BOARD_COLUMNS, BOARD_ROWS, tilePosition, tiles, type TileKind } from '../data/board'
import type { Team } from '../store/gameStore'
import styles from './Board.module.css'

const TILE = 100

const KIND_COLORS: Record<TileKind, string> = {
  start: '#06d6a0',
  normal: '#2b3470',
  question: '#7b2cbf',
  finish: '#ffd166',
}

function tileLabel(index: number, kind: TileKind): string {
  if (kind === 'start') return 'START'
  if (kind === 'finish') return 'FINISH'
  if (kind === 'question') return '?'
  return String(index)
}

interface BoardProps {
  teams: Team[]
}

export function Board({ teams }: BoardProps) {
  return (
    <svg className={styles.board} viewBox={`0 0 ${BOARD_COLUMNS * TILE} ${BOARD_ROWS * TILE}`}>
      {tiles.map((tile) => (
        <g key={tile.index} transform={`translate(${tile.col * TILE} ${tile.row * TILE})`}>
          <rect
            x={4}
            y={4}
            width={TILE - 8}
            height={TILE - 8}
            rx={12}
            fill={KIND_COLORS[tile.kind]}
          />
          <text x={12} y={30} className={styles.label}>
            {tileLabel(tile.index, tile.kind)}
          </text>
        </g>
      ))}
      {teams.map((team, i) => {
        const { col, row } = tilePosition(team.position)
        // Up to 6 pawns share a tile in a 3x2 grid.
        const cx = col * TILE + 25 + (i % 3) * 25
        const cy = row * TILE + 52 + Math.floor(i / 3) * 26
        return (
          <motion.circle
            key={team.id}
            r={11}
            fill={team.color}
            stroke="#fff"
            strokeWidth={3}
            initial={false}
            animate={{ cx, cy }}
            transition={{ type: 'spring', stiffness: 120, damping: 15 }}
          />
        )
      })}
    </svg>
  )
}
