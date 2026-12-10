import { animate as animateValue, useAnimate } from 'motion/react'
import { useEffect, useEffectEvent, useRef, type ComponentType } from 'react'
import { gameConfig } from '../config/game.config'
import type { Tile, TileType } from '../config/types'
import { BOARD_COLUMNS, BOARD_ROWS, tilePosition } from '../data/board'
import { useT } from '../i18n/useT'
import { sfx } from '../lib/sfx'
import { snakeSpine, type Point } from '../lib/snake'
import type { Move, Team } from '../store/gameStore'
import styles from './Board.module.css'
import { Pawn } from './Pawn'

const TILE = 100
const ROW_PITCH = 160
// Pawns are drawn at 1.6 times their original size; effects around them scale with it.
const GROW = 1.6
const PAWN_SCALE = 1.15 * GROW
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
  money: { color: '#a47148' },
  // The snake or ladder drawn on top already shows what these tiles do.
  snake: { color: '#8ecae6' },
  ladder: { color: '#8ecae6' },
}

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

// Eighth note, head at the origin.
function Note({ x, y, scale, angle }: { x: number; y: number; scale: number; angle: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale}) translate(-3 5)`}>
      <ellipse rx={4} ry={3} transform="rotate(-20)" />
      <path d="M3.6 -1 V-13 Q4.6 -9 9 -8" fill="none" strokeWidth={1.6} />
    </g>
  )
}

// Icons are drawn around the origin, about 16 units wide, in the ink colour of the group.
// `cut` is the paper colour, used for details that show the paper through the icon.
type IconProps = { cut: string }

const Ball = ({ cut }: IconProps) => (
  <g transform="scale(1.35)">
    <path d="M-9 0Q0 -10 9 0Q0 10 -9 0Z" />
    <path
      d="M-3 0H3M-2 -1.5V1.5M0 -1.5V1.5M2 -1.5V1.5M-5.5 -2.5Q-6.3 0 -5.5 2.5M5.5 -2.5Q6.3 0 5.5 2.5"
      stroke={cut}
      strokeWidth={1}
      fill="none"
    />
  </g>
)

const Clapperboard = ({ cut }: IconProps) => (
  <>
    <rect x={-7} y={-3} width={14} height={11} rx={1} />
    <g transform="rotate(-12 -7 -3)">
      <rect x={-7} y={-8} width={14} height={4} />
      {[-5, 0, 5].map((x) => (
        <polygon key={x} points={`${x - 1},-8 ${x + 2},-8 ${x},-4 ${x - 3},-4`} fill={cut} />
      ))}
    </g>
  </>
)

const Burger = ({ cut }: IconProps) => (
  <g transform="scale(1.35)">
    <path d="M-8 -1A8 6 0 0 1 8 -1Z" />
    <rect x={-8} y={0} width={16} height={3} rx={1.5} />
    <path d="M-8 4H8V5Q8 8 5 8H-5Q-8 8 -8 5Z" />
    {[-4, 0, 4].map((x) => (
      <ellipse key={x} cx={x} cy={-4} rx={1} ry={0.6} fill={cut} />
    ))}
  </g>
)

const Earth = () => (
  <g transform="scale(1.1)">
    <path
      d="M-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0ZM-7.6 0a7.6 7.6 0 1 1 15.2 0a7.6 7.6 0 1 1 -15.2 0Z"
      fillRule="evenodd"
    />
    <path
      transform="scale(0.85)"
      d="M-7 -4Q-5 -7 -2 -6L-1 -4Q-3 -3 -3 -1L-4 0Q-5 -2 -7 -2ZM-3.5 1Q-1.5 0.5 -0.5 2Q-1 5 -2.5 7Q-3.5 5 -3.5 1ZM2 -6Q5 -6.5 6 -4L4 -3L2 -3.5ZM1.5 -2Q5 -2.5 6.5 0Q5 3 4 6Q2 4 1.5 1Z"
    />
  </g>
)

const Photo = ({ cut }: IconProps) => (
  <>
    <rect x={-8} y={-6} width={16} height={12} rx={1.5} />
    <polygon points="-6,5 -2,-1 1,3 3,0 6,5" fill={cut} />
    <circle cx={4} cy={-3} r={1.8} fill={cut} />
  </>
)

const Bill = ({ cut }: IconProps) => (
  <>
    <rect x={-9} y={-5} width={18} height={10} rx={1} />
    <circle r={2.5} fill={cut} />
    <circle cx={-6} cy={0} r={1} fill={cut} />
    <circle cx={6} cy={0} r={1} fill={cut} />
  </>
)

const ICONS: Partial<Record<TileType, ComponentType<IconProps>>> = {
  'trivia-sport': Ball,
  'trivia-entertainment': Clapperboard,
  'trivia-food': Burger,
  'trivia-world': Earth,
  logo: Photo,
  money: Bill,
}

type Range = [number, number]
type Zone = { x: Range; y: Range; scale: Range; optional?: boolean }
type Spot = [x: number, y: number, scale: number, angle: number]

// Places where icons may sit, clear of the ribbon cross and the tile number; each tile
// picks a stable random position, size and angle inside every zone.
const ZONES: Zone[] = [
  { x: [62, 84], y: [18, 32], scale: [0.6, 1.1] },
  { x: [76, 88], y: [36, 44], scale: [0.45, 0.6], optional: true },
  { x: [16, 32], y: [64, 82], scale: [0.6, 1.1] },
  { x: [36, 44], y: [82, 90], scale: [0.45, 0.6], optional: true },
  { x: [64, 80], y: [64, 80], scale: [0.6, 1.1] },
]
// The money bag fills the middle, so only the corners are left.
const MONEY_ZONES: Zone[] = [
  { x: [82, 88], y: [18, 34], scale: [0.5, 0.75] },
  { x: [12, 16], y: [60, 88], scale: [0.5, 0.75] },
  { x: [83, 88], y: [58, 88], scale: [0.5, 0.75] },
]

const lerp = ([min, max]: Range, t: number) => min + (max - min) * t

function scatter(index: number, zones: Zone[]): Spot[] {
  return zones.flatMap((zone, i) => {
    const r = (k: number) => (rand(index, 20 + i * 7 + k) + 1) / 2
    if (zone.optional && r(5) < 0.5) return []
    return [[lerp(zone.x, r(0)), lerp(zone.y, r(1)), lerp(zone.scale, r(2)), (r(3) * 2 - 1) * 30]]
  })
}

// Pattern printed on the paper.
function Paper({ type, color, index }: { type: TileType; color: string; index: number }) {
  const spots = scatter(index, type === 'money' ? MONEY_ZONES : ZONES)
  if (type === 'music') {
    return (
      <g fill="#3c096c" stroke="#3c096c" opacity={0.6} className={styles.overlay}>
        {spots.map(([x, y, scale, angle]) => (
          <Note key={`${x}-${y}`} x={x} y={y} scale={scale * 1.15} angle={angle} />
        ))}
      </g>
    )
  }
  const Icon = ICONS[type]
  if (Icon) {
    return (
      <g fill={`color-mix(in srgb, ${color} 70%, black)`} className={styles.overlay}>
        {spots.map(([x, y, scale, angle]) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
            <Icon cut={color} />
          </g>
        ))}
      </g>
    )
  }
  if (type !== 'snake' && type !== 'ladder') return null
  return (
    <g fill="#fff" opacity={0.25} className={styles.overlay}>
      {[
        [66, 22],
        [84, 36],
        [20, 70],
        [36, 86],
        [72, 78],
        [88, 90],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={3} />
      ))}
    </g>
  )
}

// A gift: tile with a ribbon cross and a bow on top.
function Present({
  color,
  ribbon,
  type,
  index,
}: {
  color: string
  ribbon: string
  type: TileType
  index: number
}) {
  // One of the two sides is visible as well, chosen per tile.
  const left = rand(index, 50) < 0
  const faceX = left ? 10 : 4
  const faceW = TILE - 14
  const mid = faceX + faceW / 2
  const shade = (c: string) => `color-mix(in srgb, ${c} 70%, black)`
  return (
    <>
      <rect x={6} y={9} width={TILE - 8} height={TILE - 8} rx={8} fill="#000" opacity={0.3} />
      <rect
        x={4}
        y={4}
        width={TILE - 8}
        height={TILE - 8}
        rx={8}
        fill={`color-mix(in srgb, ${color} 60%, black)`}
      />
      <rect x={faceX} y={4} width={faceW} height={TILE - 14} rx={8} fill={color} />
      <rect
        x={faceX}
        y={4}
        width={faceW}
        height={TILE - 14}
        rx={8}
        fill="url(#present-shine)"
        className={styles.overlay}
      />
      <Paper type={type} color={color} index={index} />
      <rect x={mid - 4} y={4} width={8} height={TILE - 14} fill={ribbon} />
      <rect x={faceX} y={43} width={faceW} height={8} fill={ribbon} />
      <rect x={left ? 4 : faceX + faceW} y={43} width={6} height={8} fill={shade(ribbon)} />
      <rect x={mid - 4} y={TILE - 10} width={8} height={6} fill={shade(ribbon)} />
      <g transform={`translate(${mid - 50} 0)`}>
        <ellipse cx={42} cy={8} rx={11} ry={6} transform="rotate(-25 42 8)" fill={ribbon} />
        <ellipse cx={58} cy={8} rx={11} ry={6} transform="rotate(25 58 8)" fill={ribbon} />
        <circle cx={50} cy={9} r={4} fill={ribbon} stroke="rgb(0 0 0 / 0.3)" />
      </g>
    </>
  )
}

// A flat-style sack of money, standing on the tile.
function MoneyBag() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 31L40 28L44 40L41 42ZM66 31L60 28L56 40L59 42Z" fill="#008b6a" />
      <path d="M42 39H58Q74 55 75.5 72Q77 86 60 88H40Q24 87 25 72Q27 55 42 39Z" fill="#008b6a" />
      <path d="M42 39H57Q70 55 72 72Q72 82 50 82.5Q27 82 25.5 72Q27 55 42 39Z" fill="#5bc596" />
      <path d="M41 24Q50 21 59 24L57 40H43Z" fill="#5bc596" />
      <g fill="none" stroke="#f5b700" strokeWidth={2.2}>
        <path d="M41.5 41Q50 44 58.5 41" />
        <path d="M58 41.5Q62 45 67 45M58 42Q63 48 68 48" strokeWidth={1.8} />
      </g>
      <text
        x={48}
        y={72}
        textAnchor="middle"
        fontSize={28}
        fontWeight={700}
        fontStyle="italic"
        fill="#eeeeee"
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

// A string of evergreen garland follows the same path as the former snake.
function Garland({ from, to }: { from: number; to: number }) {
  const spine = snakeSpine(center(from), center(to))
  const path = spine.map(({ x, y }) => `${x},${y}`).join(' ')
  return (
    <g className={styles.overlay}>
      <polyline
        points={path}
        fill="none"
        stroke="#173f26"
        strokeWidth={13}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points={path}
        fill="none"
        stroke="#2d6a4f"
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {spine.map((point, index) =>
        index > 1 && index < spine.length - 2 && index % 2 === 0 ? (
          <g
            key={`sprig-${index}`}
            transform={`translate(${point.x} ${point.y}) rotate(${point.angle})`}
          >
            <path
              d="M6 0Q0 -1 -4 -9L-3 -4L-11 -7L-6 0L-11 7L-3 4L-4 9Q0 1 6 0Z"
              fill={index % 2 === 0 ? '#40916c' : '#52b788'}
              stroke="#1b4332"
              strokeWidth={0.8}
              strokeLinejoin="round"
            />
          </g>
        ) : null,
      )}
      {spine.map((point, index) =>
        index >= 5 && index < spine.length - 2 && index % 8 === 5 ? (
          <g key={`light-${index}`}>
            <circle
              cx={point.x}
              cy={point.y}
              r={4.5}
              fill={index % 16 === 5 ? '#d62828' : '#fcbf49'}
              stroke="#713f12"
              strokeWidth={1}
            />
            <circle cx={point.x - 1} cy={point.y - 1} r={1.2} fill="#fff3b0" />
          </g>
        ) : null,
      )}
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
            ring.current?.setAttribute('rx', String((8 + 44 * t) * GROW))
            ring.current?.setAttribute('ry', String((8 + 44 * t) * GROW * 0.4))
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
          await hop(
            points[i - 1],
            points[i],
            (climbing ? 8 : 30) * GROW,
            climbing ? stepMs * 0.6 : stepMs,
          )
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
      {active && (
        <ellipse className={styles.glow} rx={22 * GROW} ry={7 * GROW} fill={team.color} />
      )}
      <g ref={body} transform={`scale(${PAWN_SCALE})`}>
        <Pawn pawn={team.pawn} color={team.color} equipped={team.equipped} />
      </g>
    </g>
  )
}

// Resting place of every pawn: pawns that share a tile stand side by side.
function slots(teams: Team[]): Point[] {
  return teams.map((team, i) => {
    const sharing = teams.filter((other) => other.position === team.position)
    const rank = teams.slice(0, i).filter((other) => other.position === team.position).length
    const spacing = sharing.length > 1 ? Math.min(26 * GROW, (66 * GROW) / (sharing.length - 1)) : 0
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
        viewBox={`0 -60 ${BOARD_COLUMNS * TILE} ${BOARD_ROWS * ROW_PITCH + 60}`}
      >
        <defs>
          <linearGradient id="present-shine" x1={0} y1={0} x2={0} y2={1}>
            <stop offset={0} stopColor="#fff" stopOpacity={0.3} />
            <stop offset={0.5} stopColor="#fff" stopOpacity={0} />
            <stop offset={1} stopColor="#000" stopOpacity={0.15} />
          </linearGradient>
        </defs>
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
                type={tile.type}
                index={tile.index}
                ribbon={tile.type === 'finish' ? '#c1121f' : '#f4d35e'}
              />
              {tile.type === 'money' && <MoneyBag />}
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
            <Garland key={tile.index} from={tile.index} to={tile.target} />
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
    </div>
  )
}
