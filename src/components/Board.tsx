import { animate as animateValue, useAnimate } from 'motion/react'
import { useEffect, useEffectEvent, useRef } from 'react'
import { gameConfig } from '../config/game.config'
import type { Tile, TileType } from '../config/types'
import { BOARD_COLUMNS, BOARD_ROWS, tilePosition } from '../data/board'
import { useT } from '../i18n/useT'
import { sfx } from '../lib/sfx'
import { snakeOutline, snakeSpine, type Point } from '../lib/snake'
import type { Move, Team } from '../store/gameStore'
import styles from './Board.module.css'
import { Pawn } from './Pawn'

const TILE = 100
const ROW_PITCH = 160
const PAWN_SCALE = 1.15
// Pawns stand a bit below the middle of a tile.
const FEET_OFFSET = 28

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
  start: { color: '#e0a800' },
  finish: { color: '#e0a800' },
  'trivia-sport': { color: '#3a86ff' },
  'trivia-entertainment': { color: '#d6336c' },
  'trivia-food': { color: '#e8590c' },
  'trivia-world': { color: '#2b9348' },
  music: { color: '#7b2cbf' },
  logo: { color: '#0b8ea8' },
  money: { color: '#6a994e' },
  // The snake or ladder drawn on top already shows what these tiles do.
  snake: { color: '#8ecae6' },
  ladder: { color: '#8ecae6' },
}

const UNLISTED: TileType[] = ['start', 'finish', 'snake', 'ladder']
const LEGEND_ORDER = (Object.keys(TILE_STYLE) as TileType[]).filter(
  (type) => !UNLISTED.includes(type),
)

const center = (index: number) => {
  const { x, y } = origin(index)
  return { x: x + TILE / 2, y: y + TILE / 2 }
}

const feet = ({ x, y }: Point): Point => ({ x, y: y + FEET_OFFSET })

const rungCount = (length: number) => Math.max(2, Math.floor(length / 36))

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

// Side view of a stack of gulden coins, standing on the tile.
function CoinStack() {
  return (
    <g stroke="#8a6508" strokeWidth={1}>
      {[0, 1, 2, 3].map((i) => {
        const cy = 78 - i * 7
        return (
          <g key={i}>
            <ellipse cx={50} cy={cy + 5} rx={22} ry={7} fill="#c99a14" />
            <rect x={28} y={cy} width={44} height={5} fill="#c99a14" stroke="none" />
            <line x1={28} y1={cy} x2={28} y2={cy + 5} />
            <line x1={72} y1={cy} x2={72} y2={cy + 5} />
            <ellipse cx={50} cy={cy} rx={22} ry={7} fill="#f4c430" />
          </g>
        )
      })}
      <text
        x={50}
        y={53}
        textAnchor="middle"
        fontSize={11}
        fontWeight={700}
        fontStyle="italic"
        fill="#8a6508"
        stroke="none"
      >
        ƒ
      </text>
    </g>
  )
}

function Ladder({ from, to }: { from: number; to: number }) {
  const { a, b, length, d, n } = lineGeometry(from, to)
  const rail = 9
  const rungs = rungCount(length)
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
  const spine = snakeSpine(center(from), center(to))
  const { x, y, angle } = spine[0]
  return (
    <g className={styles.overlay}>
      <path
        d={snakeOutline(spine)}
        fill="#ef476f"
        stroke="#9d0208"
        strokeWidth={2}
        strokeLinejoin="round"
        opacity={0.92}
      />
      {/* Local +x points away from the body. */}
      <g transform={`translate(${x} ${y}) rotate(${angle + 180})`}>
        <path
          d="M14 0 L25 0 M25 0 L30 -4 M25 0 L30 4"
          stroke="#d00000"
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx={3} cy={0} rx={14} ry={11} fill="#ef476f" stroke="#9d0208" strokeWidth={2} />
        {[-5, 5].map((eyeY) => (
          <g key={eyeY}>
            <circle cx={7} cy={eyeY} r={3.4} fill="#fff" />
            <circle cx={8} cy={eyeY} r={1.7} fill="#1b1b2f" />
          </g>
        ))}
      </g>
    </g>
  )
}

// Points a pawn passes during a move, in order.
function moveRoute({ path, style }: Move): Point[] {
  if (style === 'walk') return path.map((index) => feet(center(index)))
  const [from, to] = path
  if (style === 'slide') return snakeSpine(center(from), center(to)).map(feet)
  const { a, length, d } = lineGeometry(from, to)
  const rungs = rungCount(length)
  return Array.from({ length: rungs + 1 }, (_, i) =>
    feet({ x: a.x + (d.x * length * i) / rungs, y: a.y + (d.y * length * i) / rungs }),
  )
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface BoardPawnProps {
  team: Team
  // Resting place when the pawn is not moving.
  slot: Point
  active: boolean
  move?: Move
  onMoveEnd: () => void
}

// A pawn that hops along `move` tile by tile, lands with a squash and a ring, waits a
// moment and then reports the arrival.
function BoardPawn({ team, slot, active, move, onMoveEnd }: BoardPawnProps) {
  const [scope, animate] = useAnimate<SVGGElement>()
  const body = useRef<SVGGElement>(null)
  const ring = useRef<SVGEllipseElement>(null)
  const placed = useRef(false)
  const moveKey = move ? `${move.style}:${move.path.join(',')}` : ''
  const arrive = useEffectEvent(onMoveEnd)
  const route = useEffectEvent(() => (move ? { style: move.style, points: moveRoute(move) } : null))

  useEffect(() => {
    if (moveKey) return
    const transition = placed.current
      ? { type: 'spring' as const, stiffness: 220, damping: 22 }
      : { duration: 0 }
    placed.current = true
    void animate(scope.current, { x: slot.x, y: slot.y }, transition)
  }, [animate, scope, slot.x, slot.y, moveKey])

  useEffect(() => {
    const current = route()
    if (!current) return
    let cancelled = false
    const { stepMs, slideMs, landingDelayMs } = gameConfig.animation
    const { style, points } = current

    const hop = (from: Point, to: Point, height: number, ms: number) =>
      animate(
        scope.current,
        { x: [from.x, to.x], y: [from.y, Math.min(from.y, to.y) - height, to.y] },
        { duration: ms / 1000, x: { ease: 'linear' }, y: { ease: ['easeOut', 'easeIn'] } },
      )

    const land = () => {
      sfx.land()
      return Promise.all([
        animateValue(0, 1, {
          duration: 0.45,
          onUpdate: (t) => {
            const s = Math.sin(t * Math.PI * 2) * (1 - t) * 0.3
            body.current?.setAttribute(
              'transform',
              `scale(${PAWN_SCALE * (1 + s)} ${PAWN_SCALE * (1 - s)})`,
            )
          },
        }),
        animateValue(0, 1, {
          duration: 0.7,
          onUpdate: (t) => {
            ring.current?.setAttribute('rx', String(8 + 44 * t))
            ring.current?.setAttribute('ry', String((8 + 44 * t) * 0.4))
            ring.current?.setAttribute('opacity', String(1 - t))
          },
        }),
      ])
    }

    const run = async () => {
      await animate(scope.current, { x: points[0].x, y: points[0].y }, { duration: 0.15 })
      if (style === 'slide') {
        sfx.slide(slideMs / 1000)
        await animate(
          scope.current,
          { x: points.map((p) => p.x), y: points.map((p) => p.y) },
          { duration: slideMs / 1000, ease: 'easeIn' },
        )
      } else {
        const climbing = style === 'climb'
        for (let i = 1; i < points.length && !cancelled; i++) {
          await hop(points[i - 1], points[i], climbing ? 8 : 30, climbing ? stepMs * 0.6 : stepMs)
          sfx.step(climbing ? 1 + i * 0.08 : 1)
        }
      }
      if (cancelled) return
      await land()
      await wait(landingDelayMs)
      if (!cancelled) arrive()
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [animate, scope, moveKey])

  return (
    <g ref={scope}>
      <ellipse
        ref={ring}
        rx={0}
        ry={0}
        fill="none"
        stroke={team.color}
        strokeWidth={4}
        opacity={0}
      />
      {active && <ellipse className={styles.glow} rx={22} ry={7} fill={team.color} />}
      <g ref={body} transform={`scale(${PAWN_SCALE})`}>
        <Pawn pawn={team.pawn} color={team.color} hat={team.equipped.head} />
      </g>
    </g>
  )
}

// Resting place of every pawn: pawns that share a tile stand side by side.
function slots(teams: Team[]): Point[] {
  return teams.map((team, i) => {
    const sharing = teams.filter((other) => other.position === team.position)
    const rank = teams.slice(0, i).filter((other) => other.position === team.position).length
    const spacing = sharing.length > 1 ? Math.min(26, 66 / (sharing.length - 1)) : 0
    const { x, y } = feet(center(team.position))
    return { x: x + (rank - (sharing.length - 1) / 2) * spacing, y }
  })
}

interface BoardProps {
  board: Tile[]
  teams: Team[]
  currentTeamId?: string
  // Move of the current team, animated on the board.
  move?: Move
  onMoveEnd?: () => void
}

export function Board({ board, teams, currentTeamId, move, onMoveEnd = () => {} }: BoardProps) {
  const t = useT()
  const resting = slots(teams)
  // The current team is drawn last, on top of the others.
  const order = teams
    .map((team, i) => ({ team, slot: resting[i] }))
    .sort((a, b) => Number(a.team.id === currentTeamId) - Number(b.team.id === currentTeamId))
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
              data-tile={tile.index}
              transform={`translate(${x} ${y}) rotate(${tilt(tile.index)} 50 50)`}
            >
              <Present
                color={tileStyle.color}
                ribbon={tile.type === 'finish' ? '#c1121f' : '#f4d35e'}
              />
              {tile.type === 'money' && <CoinStack />}
              {tile.type === 'start' || tile.type === 'finish' ? (
                <text x={50} y={58} textAnchor="middle" className={styles.label}>
                  {t(`tile.${tile.type}`)}
                </text>
              ) : (
                <text x={10} y={34} className={styles.label}>
                  {tile.index}
                </text>
              )}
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
        {order.map(({ team, slot }) => (
          <BoardPawn
            key={team.id}
            team={team}
            slot={slot}
            active={team.id === currentTeamId}
            move={team.id === currentTeamId ? move : undefined}
            onMoveEnd={onMoveEnd}
          />
        ))}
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
