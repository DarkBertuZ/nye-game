import { motion } from 'motion/react'
import type { Tile, TileType } from '../config/types'
import { BOARD_COLUMNS, BOARD_ROWS, tilePosition } from '../data/board'
import { useT } from '../i18n/useT'
import type { Team } from '../store/gameStore'
import styles from './Board.module.css'

const TILE = 100
const ROW_PITCH = 160

// Stable pseudo-random value in [-1, 1] per tile and seed.
const rand = (index: number, seed: number) => {
  const x = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}

// Top-left of a tile: grid position plus a gentle wave along the path and a little jitter.
// Tiles at a row turn (e.g. 9 -> 10) are pulled towards each other so the path stays connected.
const origin = (index: number) => {
  const { col, row } = tilePosition(index)
  const turn = index % BOARD_COLUMNS
  const pull = turn === 0 && index > 0 ? 40 : turn === BOARD_COLUMNS - 1 ? -14 : 0
  return {
    x: col * TILE + rand(index, 1) * 4,
    y: row * ROW_PITCH + Math.sin(index * 0.55) * 12 + rand(index, 2) * 6 + pull,
  }
}

// Stable tilt per tile, between -7 and +7 degrees.
const tilt = (index: number) => rand(index, 3) * 7

const TILE_STYLE: Record<TileType, { color: string }> = {
  start: { color: '#06d6a0' },
  finish: { color: '#e0a800' },
  'trivia-sport': { color: '#3a86ff' },
  'trivia-entertainment': { color: '#d6336c' },
  'trivia-food': { color: '#e8590c' },
  'trivia-world': { color: '#2b9348' },
  music: { color: '#7b2cbf' },
  logo: { color: '#0b8ea8' },
  money: { color: '#6a994e' },
  snake: { color: '#9d0208' },
  ladder: { color: '#8d5a2b' },
}

const LEGEND_ORDER = Object.keys(TILE_STYLE) as TileType[]

const center = (index: number) => {
  const { x, y } = origin(index)
  return { x: x + TILE / 2, y: y + TILE / 2 }
}

// Unit direction and normal of the line between two tiles.
function lineGeometry(from: number, to: number) {
  const a = center(from)
  const b = center(to)
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const d = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
  return { a, b, length, d, n: { x: -d.y, y: d.x } }
}

// A gift: tile with a ribbon cross and a bow on top.
function Present({ color, ribbon }: { color: string; ribbon: string }) {
  return (
    <>
      <rect x={4} y={4} width={TILE - 8} height={TILE - 8} rx={8} fill={color} />
      <rect x={46} y={4} width={8} height={TILE - 8} fill={ribbon} />
      <rect x={4} y={46} width={TILE - 8} height={8} fill={ribbon} />
      <ellipse cx={42} cy={8} rx={11} ry={6} transform="rotate(-25 42 8)" fill={ribbon} />
      <ellipse cx={58} cy={8} rx={11} ry={6} transform="rotate(25 58 8)" fill={ribbon} />
      <circle cx={50} cy={9} r={4} fill={ribbon} stroke="rgb(0 0 0 / 0.3)" />
    </>
  )
}

function Ladder({ from, to }: { from: number; to: number }) {
  const { a, b, length, d, n } = lineGeometry(from, to)
  const rail = 9
  const rungs = Math.max(2, Math.floor(length / 36))
  return (
    <g className={styles.overlay} stroke="#d4a373" strokeWidth={5} strokeLinecap="round">
      {[-rail, rail].map((offset) => (
        <line
          key={offset}
          x1={a.x + n.x * offset}
          y1={a.y + n.y * offset}
          x2={b.x + n.x * offset}
          y2={b.y + n.y * offset}
        />
      ))}
      {Array.from({ length: rungs }, (_, i) => {
        const at = ((i + 0.5) / rungs) * length
        const x = a.x + d.x * at
        const y = a.y + d.y * at
        return (
          <line
            key={i}
            strokeWidth={4}
            x1={x - n.x * rail}
            y1={y - n.y * rail}
            x2={x + n.x * rail}
            y2={y + n.y * rail}
          />
        )
      })}
    </g>
  )
}

// A snake slides from its head (`from`, high) down to its tail (`to`, low).
function Snake({ from, to }: { from: number; to: number }) {
  const { a, b, length, d, n } = lineGeometry(from, to)
  const bend = length * 0.18
  const c1 = { x: a.x + d.x * (length / 3) + n.x * bend, y: a.y + d.y * (length / 3) + n.y * bend }
  const c2 = {
    x: a.x + d.x * ((2 * length) / 3) - n.x * bend,
    y: a.y + d.y * ((2 * length) / 3) - n.y * bend,
  }
  return (
    <g className={styles.overlay}>
      <path
        d={`M${a.x} ${a.y} C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${b.x} ${b.y}`}
        fill="none"
        stroke="#ef476f"
        strokeWidth={10}
        strokeLinecap="round"
        opacity={0.85}
      />
      <circle cx={a.x} cy={a.y} r={10} fill="#ef476f" stroke="#fff" strokeWidth={2} />
    </g>
  )
}

interface BoardProps {
  board: Tile[]
  teams: Team[]
}

export function Board({ board, teams }: BoardProps) {
  const t = useT()
  return (
    <div className={styles.wrapper}>
      <svg
        className={styles.board}
        viewBox={`0 -30 ${BOARD_COLUMNS * TILE} ${BOARD_ROWS * ROW_PITCH + 30}`}
      >
        {board.map((tile) => {
          const { x, y } = origin(tile.index)
          const tileStyle = TILE_STYLE[tile.type]
          return (
            <g
              key={tile.index}
              transform={`translate(${x} ${y}) rotate(${tilt(tile.index)} 50 50)`}
            >
              <Present
                color={tileStyle.color}
                ribbon={tile.type === 'finish' ? '#c1121f' : '#f4d35e'}
              />
              <text x={10} y={34} className={styles.label}>
                {tile.index}
              </text>
            </g>
          )
        })}
        {board.map((tile) =>
          tile.target === undefined ? null : tile.type === 'ladder' ? (
            <Ladder key={tile.index} from={tile.index} to={tile.target} />
          ) : (
            <Snake key={tile.index} from={tile.index} to={tile.target} />
          ),
        )}
        {teams.map((team, i) => {
          const { x, y } = origin(team.position)
          // Up to 6 pawns share a tile in a 3x2 grid.
          const cx = x + 25 + (i % 3) * 25
          const cy = y + 62 + Math.floor(i / 3) * 22
          return (
            <motion.circle
              key={team.id}
              r={10}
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
      <ul className={styles.legend} aria-label={t('board.legend')}>
        {LEGEND_ORDER.map((type) => (
          <li key={type} className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: TILE_STYLE[type].color }} />
            {t(`tile.${type}`)}
          </li>
        ))}
      </ul>
    </div>
  )
}
