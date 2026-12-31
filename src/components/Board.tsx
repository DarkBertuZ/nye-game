import {
  animate as animateValue,
  motion,
  useAnimate,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
import { useEffect, useEffectEvent, useRef, useState, type ComponentType } from 'react'
import { gameConfig } from '../config/game.config'
import type { Tile, TileType } from '../config/types'
import { BOARD_COLUMNS, boardRows, tileBelow, tilePosition } from '../data/board'
import { useT } from '../i18n/useT'
import { confettiBurst } from '../lib/confetti'
import { sfx } from '../lib/sfx'
import { snakeSpine, type Point } from '../lib/snake'
import { crossedRibbons, type Ribbon } from '../lib/turn'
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

// Board changes during the game (companion app), in seconds: zoom out to fit the new rows,
// blow up the old finish, drop the new presents in one by one, then let new snakes and
// ladders crawl in.
const ZOOM_S = 0.8
const SHAKE_S = 0.6
const FUSE_S = ZOOM_S + SHAKE_S
const STAGGER_S = 0.12
const DROP_S = 0.5
const CRAWL_S = 1
const TILE_TAPS = ['tap1', 'tap2', 'tap3'] as const

interface Arrivals {
  id: number
  grown: boolean
  gift: boolean
  before: Tile[]
  // Old finish that explodes when the board grew.
  finish?: Tile
  // Delay per changed tile; tiles from `firstNew` on drop in, the others pop (or fade
  // when the board grew).
  tiles: Map<number, number>
  firstNew: number
  // Delay per new snake or ladder, by its start tile.
  jumps: Map<number, number>
  end: number
}

function arrivals(id: number, before: Tile[], after: Tile[], gift: boolean): Arrivals {
  const grown = after.length > before.length
  // The old finish is replaced by a new tile that drops in after the explosion.
  const firstNew = grown ? before.length - 1 : before.length
  const dropStart = FUSE_S + 0.3
  const crawl = grown ? dropStart + (after.length - firstNew - 1) * STAGGER_S + DROP_S : 0
  const tiles = new Map<number, number>()
  for (const tile of after) {
    const old = before[tile.index]
    if (tile.index >= firstNew) {
      tiles.set(tile.index, dropStart + (tile.index - firstNew) * STAGGER_S)
    } else if (old.type !== tile.type || old.target !== tile.target) {
      tiles.set(tile.index, crawl)
    }
  }
  const jumps = new Map<number, number>()
  for (const tile of after) {
    if (tile.target !== undefined && before[tile.index]?.target !== tile.target) {
      jumps.set(tile.index, crawl)
    }
  }
  const end = crawl + (jumps.size > 0 ? CRAWL_S : 0)
  const finish = grown ? before[before.length - 1] : undefined
  return { id, grown, gift, before, finish, tiles, firstNew, jumps, end }
}

// Stable pseudo-random value in [-1, 1] per tile and seed.
const rand = (index: number, seed: number) => {
  const x = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453
  return (x - Math.floor(x)) * 2 - 1
}

// Top-left of a tile: grid position plus a gentle wave along the path and a little jitter.
// Tiles at a row turn (e.g. 9 -> 10) are pulled towards each other so the path stays connected.
// Rows go up from y = 0, so tiles added later do not move the existing ones.
const origin = (index: number) => {
  const { col, row } = tilePosition(index)
  const turn = index % BOARD_COLUMNS
  const pull = turn === 0 && index > 0 ? 40 : turn === BOARD_COLUMNS - 1 ? -14 : 0
  return {
    x: col * TILE + rand(index, 1) * 4,
    y: -row * ROW_PITCH + Math.sin(index * 0.55) * 12 + rand(index, 2) * 6 + pull,
  }
}

// Stable tilt per tile, between -7 and +7 degrees.
const tilt = (index: number) => rand(index, 3) * 7

const TILE_STYLE: Record<TileType, { color: string }> = {
  start: { color: '#e0a800' },
  finish: { color: '#e0a800' },
  'trivia-sport': { color: '#74c6ff' },
  'trivia-entertainment': { color: '#d6336c' },
  'trivia-food': { color: '#e8590c' },
  'trivia-world': { color: '#2b9348' },
  'trivia-geography': { color: '#00796b' },
  music: { color: '#7b2cbf' },
  logo: { color: '#a47148' },
  draw: { color: '#d88bda' },
  '30seconds': { color: '#14529a' },
  money: { color: '#d6a800' },
  chance: { color: '#44464b' },
  // The snake or ladder drawn on top already shows what these tiles do.
  snake: { color: '#8ecae6' },
  ladder: { color: '#8ecae6' },
}

const center = (index: number) => {
  const { x, y } = origin(index)
  return { x: x + TILE / 2, y: y + TILE / 2 }
}

// Room above the top row for the bows on the presents.
const viewBox = (rows: number) =>
  `0 ${-(rows - 1) * ROW_PITCH - 60} ${BOARD_COLUMNS * TILE} ${rows * ROW_PITCH + 60}`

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

const FoldedMap = ({ cut }: IconProps) => (
  <>
    <path d="M-9 -5L-3 -8L3 -5L9 -8V5L3 8L-3 5L-9 8Z" />
    <path d="M-3 -8V5M3 -5V8" stroke={cut} strokeWidth={1.5} />
  </>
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
  'trivia-geography': FoldedMap,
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
  if (type === '30seconds')
    return (
      <g fill="#9ad9ff" opacity=".95" className={styles.overlay} textAnchor="middle">
        {spots.map(([x, y, scale, angle], i) => (
          <text
            key={`${x}-${y}-${i}`}
            x={x}
            y={y}
            fontSize={28 * scale}
            fontWeight={900}
            transform={`rotate(${angle} ${x} ${y})`}
          >
            30
          </text>
        ))}
      </g>
    )
  if (type === 'draw')
    return (
      <g fill="#6b3470" opacity=".7" className={styles.overlay}>
        {spots.map(([x, y, scale, angle]) => (
          <text
            key={`${x}-${y}`}
            x={x}
            y={y}
            fontSize={32 * scale}
            transform={`rotate(${angle} ${x} ${y})`}
          >
            ✏
          </text>
        ))}
      </g>
    )
  if (type === 'music') {
    return (
      <g fill="#3c096c" stroke="#3c096c" opacity={0.6} className={styles.overlay}>
        {spots.map(([x, y, scale, angle]) => (
          <Note key={`${x}-${y}`} x={x} y={y} scale={scale * 1.15} angle={angle} />
        ))}
      </g>
    )
  }
  if (type === 'chance') {
    return (
      <g className={styles.overlay} textAnchor="middle">
        <text
          x={50}
          y={71}
          fontSize={62}
          fontWeight={900}
          fill="url(#chance-silver)"
          stroke="#34363a"
          strokeWidth={2}
        >
          ?
        </text>
        {[
          [25, 27],
          [74, 24],
          [77, 74],
          [26, 78],
          [66, 45],
        ].map(([x, y], i) => (
          <path
            key={i}
            d={`M${x} ${y - 4} L${x + 1.4} ${y - 1.4} L${x + 4} ${y} L${x + 1.4} ${y + 1.4} L${x} ${y + 4} L${x - 1.4} ${y + 1.4} L${x - 4} ${y} L${x - 1.4} ${y - 1.4} Z`}
            fill="#fff"
            opacity={i % 2 ? 0.8 : 0.55}
          />
        ))}
      </g>
    )
  }
  const Icon = ICONS[type]
  if (Icon) {
    return (
      <>
        <defs>
          <clipPath id={`paper-icons-clip-${index}`}>
            <rect x={4} y={4} width={TILE - 14} height={TILE - 14} rx={8} />
          </clipPath>
        </defs>
        <g
          fill={`color-mix(in srgb, ${color} 70%, black)`}
          className={styles.overlay}
          clipPath={`url(#paper-icons-clip-${index})`}
        >
          {spots.map(([x, y, scale, angle]) => (
            <g
              key={`${x}-${y}`}
              transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale * 2})`}
            >
              <Icon cut={color} />
            </g>
          ))}
        </g>
      </>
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
      {type !== 'chance' && type !== 'money' && (
        <>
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
      )}
    </>
  )
}

export function SantaStriker({ lit = false }: { lit?: boolean }) {
  return (
    <g transform="rotate(36 50 50)" strokeLinejoin="round">
      <motion.path
        d="M50 10 Q50 -12 72 -12"
        stroke="#301b13"
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: 1 }}
        animate={{ pathLength: lit ? 0 : 1 }}
        transition={{ duration: FUSE_S, ease: 'linear' }}
      />
      <path
        d="M28 12a22 7 0 0 1 44 0v86a22 7 0 0 1-44 0Z"
        fill="#073626"
        stroke="#1a1617"
        strokeWidth={4}
      />
      <path d="M29 15h42v82q-21 12-42 0Z" fill="#119755" />
      <path d="M61 15h10v82l-10 4Z" fill="#075532" />
      <path d="M33 16h6v85l-6-2Z" fill="#6fe78d" />
      <path d="M29 12h42v12q-21 12-42 0Z" fill="#dd2c22" />
      <ellipse cx={50} cy={12} rx={21} ry={6} fill="#ff6040" stroke="#711a16" strokeWidth={2} />
      <ellipse cx={50} cy={10} rx={5} ry={2.5} fill="#301b13" />
      <path d="M29 28q21 12 42 0M29 87q21 12 42 0" stroke="#ffe55c" strokeWidth={6} fill="none" />
      <path
        d="M52 40 34 66h13l-4 20 23-30H53l8-16Z"
        fill="#fff5b1"
        stroke="#133527"
        strokeWidth={2.5}
      />
      {lit && (
        <motion.g
          initial={{ x: 72, y: -12 }}
          animate={{ x: [72, 63, 55.5, 51, 50], y: [-12, -11, -6.5, 1, 10] }}
          transition={{ duration: FUSE_S, ease: 'linear' }}
        >
          <circle r={17} fill="#ff6500" opacity={0.5} />
          <motion.path
            d="M0-24 4-6 16-15 7-2 24 2 6 5 11 17 0 8-7 23-6 6-23 10-9 0-20-12-4-6Z"
            fill="#ffe440"
            animate={{ scale: [0.65, 1.15, 0.65], rotate: [0, 90, 180] }}
            transition={{ duration: FUSE_S / 10, repeat: 9, ease: 'linear' }}
          />
          <circle r={6} fill="white" />
        </motion.g>
      )}
    </g>
  )
}

// Decorative money bag asset, fit within the tile package.
function MoneyBag() {
  return (
    <image
      href={`${import.meta.env.BASE_URL}img/moneybag.png`}
      x={5}
      y={5}
      width={90}
      height={90}
      preserveAspectRatio="xMidYMid meet"
    />
  )
}

function Ladder({ from, to, delay }: { from: number; to: number; delay?: number }) {
  const { a, b, length, d, n } = lineGeometry(from, to)
  const rail = 9
  const rungs = rungCount(length)
  const appear = delay !== undefined
  return (
    <g className={styles.overlay} stroke="#d4a373" strokeWidth={5} strokeLinecap="round">
      {[-rail, rail].map((offset) => (
        <motion.line
          key={offset}
          x1={a.x + n.x * offset}
          y1={a.y + n.y * offset}
          x2={b.x + n.x * offset}
          y2={b.y + n.y * offset}
          {...(appear && {
            initial: { pathLength: 0 },
            animate: { pathLength: 1 },
            transition: { delay, duration: CRAWL_S, ease: 'easeOut' },
          })}
        />
      ))}
      {Array.from({ length: rungs }, (_, i) => {
        const at = ((i + 0.5) / rungs) * length
        const x = a.x + d.x * at
        const y = a.y + d.y * at
        return (
          <motion.line
            key={i}
            strokeWidth={4}
            x1={x - n.x * rail}
            y1={y - n.y * rail}
            x2={x + n.x * rail}
            y2={y + n.y * rail}
            {...(appear && {
              initial: { opacity: 0, scale: 0 },
              animate: { opacity: 1, scale: 1 },
              transition: {
                delay: delay + (CRAWL_S * (i + 0.5)) / rungs,
                type: 'spring',
                bounce: 0.6,
              },
            })}
          />
        )
      })}
    </g>
  )
}

// A string of evergreen garland follows the same path as the former snake.
function Garland({ from, to, delay }: { from: number; to: number; delay?: number }) {
  const spine = snakeSpine(center(from), center(to))
  const path = spine.map(({ x, y }) => `${x},${y}`).join(' ')
  const appear = delay !== undefined
  // Crawls in from the head (`from`) to the tail.
  const crawl = (index: number) =>
    appear && {
      initial: { opacity: 0, scale: 0 },
      animate: { opacity: 1, scale: 1 },
      transition: { delay: delay + (CRAWL_S * index) / spine.length, type: 'spring' as const },
    }
  const string = appear && {
    initial: { pathLength: 0 },
    animate: { pathLength: 1 },
    transition: { delay, duration: CRAWL_S, ease: 'linear' as const },
  }
  return (
    <g className={styles.overlay}>
      <motion.polyline
        points={path}
        fill="none"
        stroke="#173f26"
        strokeWidth={13}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...string}
      />
      <motion.polyline
        points={path}
        fill="none"
        stroke="#2d6a4f"
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...string}
      />
      {spine.map((point, index) =>
        index > 1 && index < spine.length - 2 && index % 2 === 0 ? (
          <g
            key={`sprig-${index}`}
            transform={`translate(${point.x} ${point.y}) rotate(${point.angle})`}
          >
            <motion.path
              d="M6 0Q0 -1 -4 -9L-3 -4L-11 -7L-6 0L-11 7L-3 4L-4 9Q0 1 6 0Z"
              fill={index % 2 === 0 ? '#40916c' : '#52b788'}
              stroke="#1b4332"
              strokeWidth={0.8}
              strokeLinejoin="round"
              {...crawl(index)}
            />
          </g>
        ) : null,
      )}
      {spine.map((point, index) =>
        index >= 5 && index < spine.length - 2 && index % 8 === 5 ? (
          <motion.g key={`light-${index}`} {...crawl(index)}>
            <circle
              cx={point.x}
              cy={point.y}
              r={4.5}
              fill={index % 16 === 5 ? '#d62828' : '#fcbf49'}
              stroke="#713f12"
              strokeWidth={1}
            />
            <circle cx={point.x - 1} cy={point.y - 1} r={1.2} fill="#fff3b0" />
          </motion.g>
        ) : null,
      )}
    </g>
  )
}

const RIBBON_HALF = 66

// Finish-line tape across the path, between two posts. Broken, both halves swing from their post.
function FinishRibbon({ after, broken }: Ribbon) {
  const reducedMotion = useReducedMotion()
  const { a, b, d } = lineGeometry(after, after + 1)
  const angle = (Math.atan2(d.y, d.x) * 180) / Math.PI
  return (
    <g
      className={styles.overlay}
      data-ribbon={after}
      data-broken={broken}
      transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${angle})`}
    >
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(1 ${side}) translate(0 ${-RIBBON_HALF})`}>
          <motion.g
            style={{ originX: 0.5, originY: 0 }}
            initial={false}
            animate={{ rotate: broken ? -65 : 0, scaleY: broken ? 0.75 : 1 }}
            transition={reducedMotion ? { duration: 0 } : { type: 'spring', bounce: 0.6 }}
          >
            <path
              d={`M-9 0H9V${RIBBON_HALF}${broken ? 'L4 58L0 68L-5 59' : ''}L-9 ${RIBBON_HALF}Z`}
              fill="#d90429"
              stroke="#fff"
              strokeWidth={2.5}
            />
            {[10, 26, 42].map((y) => (
              <path key={y} d={`M-7 ${y}H0V${y + 8}H7V${y + 16}H0V${y + 8}H-7Z`} fill="#fff" />
            ))}
          </motion.g>
          <circle r={9} fill="#ffd60a" stroke="#8a6500" strokeWidth={2.5} />
        </g>
      ))}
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
  // The pawn is on its way between two tiles of `move`.
  onPass: (from: number, to: number) => void
  hidden?: boolean
  big?: boolean
  // Swollen by a bee sting: moves slowly and wobbles.
  stung?: boolean
  flattenKey?: number
  fallen?: boolean
  onGiantStep?: (tileIndex: number) => void
  onRecover?: () => void
}

// A pawn that hops along `move` tile by tile, lands with a squash and a ring, waits a
// moment and then reports the arrival.
function BoardPawn({
  team,
  slot,
  active,
  move,
  onMoveEnd,
  onPass,
  hidden,
  big,
  stung = false,
  flattenKey = 0,
  fallen = false,
  onGiantStep,
  onRecover,
}: BoardPawnProps) {
  const [scope, animate] = useAnimate<SVGGElement>()
  const wobbles = !useReducedMotion() && stung
  const body = useRef<SVGGElement>(null)
  const ring = useRef<SVGEllipseElement>(null)
  const placed = useRef(false)
  const wasHidden = useRef(hidden)
  const flattenedKey = useRef(0)
  const moveKey = move ? `${move.style}:${move.path.join(',')}` : ''
  const arrive = useEffectEvent(onMoveEnd)
  const route = useEffectEvent(() =>
    move
      ? { style: move.style, points: moveRoute(move), path: move.path, delayMs: move.delayMs }
      : null,
  )
  const pass = useEffectEvent((from: number, to: number) => onPass(from, to))
  const giantStep = useEffectEvent((tileIndex: number) => onGiantStep?.(tileIndex))
  const recover = useEffectEvent(() => onRecover?.())

  useEffect(() => {
    if (!flattenKey || big || flattenKey <= flattenedKey.current) return
    flattenedKey.current = flattenKey
    const baseScale = PAWN_SCALE
    const squash = animateValue(0, 1, {
      duration: 0.12,
      onUpdate: (t) =>
        body.current?.setAttribute(
          'transform',
          `scale(${baseScale} ${baseScale * (1 - 0.82 * t)})`,
        ),
    })
    return () => squash.stop()
  }, [flattenKey, big])

  useEffect(() => {
    if (moveKey) return
    const justRevealed = wasHidden.current && !hidden
    wasHidden.current = hidden
    const transition = fallen
      ? { duration: 0.3, ease: 'easeIn' as const }
      : placed.current && !justRevealed
        ? { type: 'spring' as const, stiffness: 220, damping: 22 }
        : { duration: 0 }
    placed.current = true
    void animate(scope.current, { x: slot.x, y: slot.y }, transition)
  }, [animate, scope, slot.x, slot.y, moveKey, hidden, fallen])

  useEffect(() => {
    const current = route()
    if (!current) return
    let cancelled = false
    const { landingDelayMs } = gameConfig.animation
    const slowdown = stung ? gameConfig.sting.slowdown : 1
    const stepMs = gameConfig.animation.stepMs * slowdown
    const slideMs = gameConfig.animation.slideMs * slowdown
    const { style, points, path, delayMs } = current

    const hop = (from: Point, to: Point, height: number, ms: number) =>
      animate(
        scope.current,
        { x: [from.x, to.x], y: [from.y, Math.min(from.y, to.y) - height, to.y] },
        // Options per axis replace the shared ones, so each needs its own duration.
        {
          x: { duration: ms / 1000, ease: 'linear' },
          y: { duration: ms / 1000, ease: ['easeOut', 'easeIn'] },
        },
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
              `scale(${PAWN_SCALE * (big ? 4 : 1) * (1 + s)} ${PAWN_SCALE * (big ? 4 : 1) * (1 - s)})`,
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

    const recoverFromFall = async () => {
      await animateValue(0, 1, {
        duration: 0.22,
        onUpdate: (t) =>
          body.current?.setAttribute(
            'transform',
            `scale(${PAWN_SCALE} ${PAWN_SCALE * (0.18 + 0.82 * t)})`,
          ),
      })
      recover()
    }

    const run = async () => {
      if (delayMs) await wait(delayMs)
      if (cancelled) return
      await animate(scope.current, { x: points[0].x, y: points[0].y }, { duration: 0.15 })
      if (style === 'slide') {
        sfx.slide(slideMs / 1000)
        await animate(
          scope.current,
          { x: points.map((p) => p.x), y: points.map((p) => p.y) },
          { duration: slideMs / 1000, ease: 'easeIn' },
        )
        if (fallen) await recoverFromFall()
      } else {
        const climbing = style === 'climb'
        for (let i = 1; i < points.length && !cancelled; i++) {
          // A ribbon hangs halfway the hop between its two tiles.
          if (!climbing) {
            void wait(stepMs / 2).then(() => !cancelled && pass(path[i - 1], path[i]))
          }
          await hop(points[i - 1], points[i], (climbing ? 8 : 30) * GROW, stepMs)
          sfx.step(climbing ? 1 + i * 0.08 : 1, Boolean(big && !climbing))
          if (fallen && i === 1) await recoverFromFall()
          if (big && style === 'walk') giantStep(path[i])
        }
        if (big && style !== 'walk') giantStep(path[path.length - 1])
      }
      if (cancelled) return
      if (style !== 'walk') pass(path[0], path[1])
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
    <g ref={scope} data-team-pawn={team.id} style={{ opacity: hidden ? 0 : 1 }}>
      <ellipse
        ref={ring}
        rx={0}
        ry={0}
        fill="none"
        stroke={team.color}
        strokeWidth={4}
        opacity={0}
      />
      {active && <ellipse className={styles.glow} rx={22 * GROW} ry={7 * GROW} fill={team.color} />}
      <g ref={body} transform={`scale(${PAWN_SCALE * (big ? 4 : 1)})`}>
        <motion.g
          style={{ originY: 1 }}
          initial={false}
          animate={{
            scaleX: stung ? 1.8 : 1,
            scaleY: stung ? 1.4 : 1,
            rotate: wobbles ? (moveKey ? [0, -13, 13, 0] : [0, -3, 3, 0]) : 0,
          }}
          transition={{
            type: 'spring',
            bounce: 0.6,
            duration: 1,
            rotate: wobbles
              ? { duration: moveKey ? 1.7 : 2.4, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.3 },
          }}
        >
          <Pawn pawn={team.pawn} color={team.color} equipped={team.equipped} />
          {stung && <circle cx={5} cy={-36} r={4.5} fill="#ff4d5a" stroke="#a4161a" />}
        </motion.g>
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
  ribbons?: Ribbon[]
  // True while the board shows that it grew; the turn should wait for it.
  onBusyChange?: (busy: boolean) => void
  santaGift?: boolean
  hiddenPawnTeamId?: string
  hiddenPawnTeamIds?: string[]
  bigPawnTeamIds?: string[]
  onPawnFlatten?: (teamId: string, position: number) => void
}

const dropIn = (delay: number) => ({
  initial: { y: -900 },
  animate: { y: 0, scaleX: [1, 1.15, 1], scaleY: [1, 0.8, 1] },
  transition: {
    y: { delay, duration: DROP_S, ease: 'easeIn' as const },
    scaleX: { delay: delay + DROP_S, duration: 0.3 },
    scaleY: { delay: delay + DROP_S, duration: 0.3 },
  },
})

const popIn = (delay: number) => ({
  initial: { scale: 0.3, opacity: 0 },
  animate: { scale: 1, opacity: 1 },
  transition: { delay, type: 'spring' as const, bounce: 0.6 },
})

const fade = (delay: number, from: number) => ({
  initial: { opacity: from },
  animate: { opacity: 1 - from },
  transition: { delay, duration: 0.4 },
})

const tileTransform = (index: number) => {
  const { x, y } = origin(index)
  return `translate(${x} ${y}) rotate(${tilt(index)} 50 50)`
}

function TileArt({ tile }: { tile: Tile }) {
  const t = useT()
  return (
    <>
      <Present
        color={TILE_STYLE[tile.type].color}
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
    </>
  )
}

function StrikerExplosion({ tile }: { tile: Tile }) {
  const [burst, setBurst] = useState(false)
  useEffect(() => {
    let bang: number | undefined
    const fuse = window.setTimeout(() => {
      sfx.santaCue('fuse')
      bang = window.setTimeout(() => {
        setBurst(true)
        sfx.santaCue('burst')
      }, FUSE_S * 1000)
    }, 0)
    return () => {
      window.clearTimeout(fuse)
      window.clearTimeout(bang)
    }
  }, [])

  if (!burst) {
    return (
      <g transform={tileTransform(tile.index)} className={styles.overlay}>
        <TileArt tile={tile} />
        <SantaStriker lit />
      </g>
    )
  }
  return (
    <g transform={tileTransform(tile.index)} className={styles.overlay}>
      <g transform="translate(50 50)" className={styles.impact}>
        <defs>
          <radialGradient id="striker-flash">
            <stop offset="0.12" stopColor="#fff" />
            <stop offset="0.35" stopColor="#fffabe" />
            <stop offset="0.56" stopColor="#ffbb23" stopOpacity={0.95} />
            <stop offset="0.76" stopColor="#ff5100" stopOpacity={0.65} />
            <stop offset="1" stopColor="#ff3600" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="striker-smoke">
            <stop offset="0.25" stopColor="#e5e1d4" />
            <stop offset="0.8" stopColor="#98908b" stopOpacity={0.75} />
            <stop offset="1" stopColor="#6c6966" stopOpacity={0} />
          </radialGradient>
        </defs>
        <motion.circle
          r={295}
          fill="none"
          stroke="#fff5c7"
          initial={{ scale: 0.12, opacity: 1, strokeWidth: 70 }}
          animate={{ scale: 1, opacity: 0, strokeWidth: 2 }}
          transition={{ duration: 0.44, ease: 'easeOut' }}
        />
        {Array.from({ length: 9 }, (_, index) => {
          const angle = (index / 9) * Math.PI * 2
          const radius = 82 + rand(index, 65) * 38
          return (
            <motion.circle
              key={index}
              r={62 + rand(index, 64) * 22}
              fill="url(#striker-smoke)"
              initial={{ opacity: 0, scale: 0 }}
              animate={{
                x: [0, Math.cos(angle) * radius, Math.cos(angle) * radius * 1.5 + 18],
                y: [0, Math.sin(angle) * radius, Math.sin(angle) * radius - 105],
                scale: [0, 0.9, 1.5],
                opacity: [0, 0.68, 0],
              }}
              transition={{ ease: 'easeOut', duration: 1.1, times: [0, 0.27, 1] }}
            />
          )
        })}
        {Array.from({ length: 26 }, (_, index) => {
          const distance = 275 + rand(index, 61) * 95
          return (
            <g key={index} transform={`rotate(${(index * 360) / 26 + rand(index, 60) * 6})`}>
              <motion.line
                stroke={index % 3 ? '#ffb42a' : '#fff8c5'}
                strokeLinecap="round"
                initial={{ opacity: 1 }}
                animate={{
                  x1: [0, distance * 0.24, distance * 0.92, distance],
                  x2: [0, distance * 0.72, distance * 0.96, distance],
                  strokeWidth: [12, 7, 4, 1],
                  opacity: [1, 1, 0.85, 0],
                }}
                transition={{
                  ease: 'easeOut',
                  duration: 0.65 + rand(index, 62) * 0.19,
                  times: [0, 0.24, 0.66, 1],
                }}
              />
            </g>
          )
        })}
        <motion.circle
          r={220}
          fill="url(#striker-flash)"
          initial={{ scale: 0.3 }}
          animate={{ scale: [0.3, 1, 1.16], opacity: [1, 1, 0] }}
          transition={{ ease: 'easeOut', duration: 0.55, times: [0, 0.24, 1] }}
        />
        <motion.path
          d="M0-178 21-74 92-142 62-48 185-72 77-9 140 44 57 39 98 151 12 66 -41 172 -42 56 -159 92 -77 13 -185-23 -66-42 -115-153 -25-72Z"
          fill="#fffbea"
          initial={{ scale: 0.5 }}
          animate={{ scale: [0.5, 1.15, 0.8], opacity: [1, 1, 0] }}
          transition={{ ease: 'easeOut', duration: 0.26, times: [0, 0.28, 1] }}
        />
      </g>
    </g>
  )
}

const SHARD_COLORS = ['#e0a800', '#c1121f', '#f4d35e', '#8a6500']

// The old finish shakes after `delay` seconds, then bursts into shards with a flash.
function Explosion({ tile, delay }: { tile: Tile; delay: number }) {
  const blast = { delay: delay + SHAKE_S }
  return (
    <g transform={tileTransform(tile.index)} className={styles.overlay}>
      <motion.g
        animate={{
          x: [0, -4, 5, -6, 7, -8, 9, 0],
          rotate: [0, -3, 3, -4, 4, -6, 6, 0],
        }}
        transition={{ delay, duration: SHAKE_S }}
      >
        <motion.g
          animate={{ scale: [1, 1.35], opacity: [1, 0] }}
          transition={{ ...blast, duration: 0.15 }}
        >
          <TileArt tile={tile} />
        </motion.g>
      </motion.g>
      {[
        { r: 90, fill: '#ff7b00', duration: 0.7 },
        { r: 70, fill: '#fff3b0', duration: 0.45 },
      ].map(({ r, fill, duration }) => (
        <motion.circle
          key={fill}
          cx={50}
          cy={50}
          r={r}
          fill={fill}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [1, 0], scale: [0.3, 1.6] }}
          transition={{ ...blast, duration, ease: 'easeOut' }}
        />
      ))}
      {Array.from({ length: 16 }, (_, i) => {
        const angle = (i / 16) * Math.PI * 2 + rand(i, 60) * 0.3
        const distance = 170 + rand(i, 61) * 70
        const dx = Math.cos(angle) * distance
        const dy = Math.sin(angle) * distance - 60
        return (
          <g key={i} transform={`translate(50 50) scale(${1 + rand(i, 62) * 0.4})`}>
            <motion.polygon
              points="-10,-7 9,-9 7,8 -8,6"
              fill={SHARD_COLORS[i % SHARD_COLORS.length]}
              initial={{ opacity: 0 }}
              animate={{
                x: [0, dx * 0.85, dx],
                y: [0, dy, dy + 140],
                rotate: [0, rand(i, 63) * 540],
                opacity: [1, 1, 0],
              }}
              transition={{ ...blast, duration: 1.1, ease: 'easeOut' }}
            />
          </g>
        )
      })}
    </g>
  )
}

// Screen position of a tile as a fraction of the window, for confetti.
function screenOrigin(index: number) {
  const rect = document.querySelector(`[data-tile="${index}"]`)?.getBoundingClientRect()
  if (!rect) return undefined
  return {
    x: (rect.left + rect.width / 2) / window.innerWidth,
    y: (rect.top + rect.height / 2) / window.innerHeight,
  }
}

export function Board({
  board,
  teams,
  currentTeamId,
  move,
  onMoveEnd = () => {},
  ribbons = [],
  onBusyChange = () => {},
  santaGift = false,
  hiddenPawnTeamId,
  hiddenPawnTeamIds,
  bigPawnTeamIds = [],
  onPawnFlatten,
}: BoardProps) {
  const [flattenKeys, setFlattenKeys] = useState<Record<string, number>>({})
  const [fallenTeamIds, setFallenTeamIds] = useState<string[]>([])
  const resting = slots(teams)
  const movingTeamId = move?.teamId ?? currentTeamId
  // The moving or current team is drawn last, on top of the others.
  const order = teams
    .map((team, i) => ({ team, slot: resting[i] }))
    .sort((a, b) => Number(a.team.id === movingTeamId) - Number(b.team.id === movingTeamId))
  const giantStep = (giantTeamId: string, tileIndex: number) => {
    const victims = teams.filter(
      (team) =>
        team.id !== giantTeamId && team.position === tileIndex && !bigPawnTeamIds.includes(team.id),
    )
    if (victims.length === 0) return
    setFlattenKeys((current) => {
      const next = { ...current }
      for (const victim of victims) next[victim.id] = (next[victim.id] ?? 0) + 1
      return next
    })
    setFallenTeamIds((current) => [
      ...current,
      ...victims.map((victim) => victim.id).filter((id) => !current.includes(id)),
    ])
    for (const victim of victims) onPawnFlatten?.(victim.id, tileBelow(tileIndex, board.length))
  }

  // Ribbons snap as the pawn passes, before the store hears about the arrival.
  const [snapped, setSnapped] = useState<number[]>([])
  const snapRibbons = (from: number, to: number) => {
    const tiles = crossedRibbons(from, to, ribbons)
      .map(({ after }) => after)
      .filter((after) => !snapped.includes(after))
    if (tiles.length === 0) return
    setSnapped([...snapped, ...tiles])
    sfx.pop()
    for (const after of tiles) confettiBurst(screenOrigin(after + 1), 60)
  }

  // Tiles, snakes and ladders that changed since the last render animate in.
  const [known, setKnown] = useState(board)
  const reducedMotion = useReducedMotion()
  const [change, setChange] = useState<Arrivals>()
  const arrived = reducedMotion && change?.grown ? undefined : change
  if (board !== known) {
    setKnown(board)
    setChange(arrivals((change?.id ?? 0) + 1, known, board, santaGift))
  }

  const rows = boardRows(board.length)
  const shownRows = useMotionValue(rows)
  const box = useTransform(shownRows, viewBox)
  useEffect(() => {
    if (reducedMotion) {
      shownRows.set(rows)
      return
    }
    const zoom = animateValue(shownRows, rows, { duration: ZOOM_S, ease: 'easeInOut' })
    return () => zoom.stop()
  }, [shownRows, rows, reducedMotion])

  const busy = useEffectEvent(onBusyChange)
  useEffect(() => {
    if (!change) return
    const timers: ReturnType<typeof setTimeout>[] = []
    const at = (seconds: number, run: () => void) => timers.push(setTimeout(run, seconds * 1000))
    if (change.grown) busy(true)
    if (!arrived) {
      at(0.25, () => busy(false))
    } else if (arrived.grown) {
      if (!arrived.gift) at(ZOOM_S + SHAKE_S, () => sfx.explosion())
      const drops = [...arrived.tiles].filter(([index]) => index >= arrived.firstNew)
      const [finish, delay] = drops[drops.length - 1]
      drops.forEach(([tile, drop], index) => {
        at(drop + DROP_S, () => {
          if (!arrived.gift) return sfx.step(1 + index * 0.06)
          sfx.santaCue(tile === finish ? 'land' : TILE_TAPS[index % TILE_TAPS.length])
        })
      })
      at(delay + DROP_S, () => confettiBurst(screenOrigin(finish), 60))
      at(arrived.end, () => busy(false))
    }
    if (arrived && arrived.jumps.size > 0) {
      at(Math.max(...arrived.jumps.values()), () =>
        arrived.gift ? sfx.santaCue('fly') : sfx.whoosh(),
      )
    }
    return () => {
      timers.forEach(clearTimeout)
      if (change.grown) busy(false)
    }
  }, [arrived, change])

  return (
    <div className={styles.wrapper}>
      <motion.svg className={styles.board} viewBox={box}>
        <defs>
          <linearGradient id="chance-silver" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" />
            <stop offset=".35" stopColor="#bfc4cc" />
            <stop offset=".55" stopColor="#fff" />
            <stop offset="1" stopColor="#8c929c" />
          </linearGradient>
          <linearGradient id="present-shine" x1={0} y1={0} x2={0} y2={1}>
            <stop offset={0} stopColor="#fff" stopOpacity={0.3} />
            <stop offset={0.5} stopColor="#fff" stopOpacity={0} />
            <stop offset={1} stopColor="#000" stopOpacity={0.15} />
          </linearGradient>
        </defs>
        {board.map((tile) => {
          const delay = arrived?.tiles.get(tile.index)
          const isNew = delay !== undefined && tile.index >= arrived!.firstNew
          // Existing tiles under a new snake or ladder change their look without leaving.
          const replaced =
            delay !== undefined && !isNew && arrived!.grown
              ? arrived!.before[tile.index]
              : undefined
          const entrance =
            delay === undefined
              ? {}
              : isNew
                ? dropIn(delay)
                : replaced
                  ? fade(delay, 0)
                  : popIn(delay)
          return (
            <g key={tile.index} data-tile={tile.index} transform={tileTransform(tile.index)}>
              {replaced && (
                <motion.g key={`before-${arrived!.id}`} {...fade(delay!, 1)}>
                  <TileArt tile={replaced} />
                </motion.g>
              )}
              <motion.g
                key={delay === undefined ? 'still' : arrived!.id}
                style={{ originY: 1 }}
                {...entrance}
              >
                <TileArt tile={tile} />
              </motion.g>
            </g>
          )
        })}
        {arrived?.finish &&
          (arrived.gift ? (
            <StrikerExplosion key={arrived.id} tile={arrived.finish} />
          ) : (
            <Explosion key={arrived.id} tile={arrived.finish} delay={ZOOM_S} />
          ))}
        {board.map((tile) => {
          if (tile.target === undefined) return null
          const key = `${tile.index}-${tile.target}`
          const delay = arrived?.jumps.get(tile.index)
          return tile.type === 'ladder' ? (
            <Ladder key={key} from={tile.index} to={tile.target} delay={delay} />
          ) : (
            <Garland key={key} from={tile.index} to={tile.target} delay={delay} />
          )
        })}
        {ribbons.map(({ after, broken }) => (
          <FinishRibbon key={after} after={after} broken={broken || snapped.includes(after)} />
        ))}
        {order.map(({ team, slot }) => (
          <BoardPawn
            key={team.id}
            team={team}
            slot={slot}
            active={team.id === currentTeamId}
            move={team.id === movingTeamId ? move : undefined}
            onMoveEnd={onMoveEnd}
            onPass={snapRibbons}
            hidden={team.id === hiddenPawnTeamId || hiddenPawnTeamIds?.includes(team.id)}
            big={bigPawnTeamIds.includes(team.id)}
            stung={Boolean(team.stungTurns)}
            flattenKey={flattenKeys[team.id]}
            fallen={fallenTeamIds.includes(team.id)}
            onGiantStep={(tileIndex) => giantStep(team.id, tileIndex)}
            onRecover={() => setFallenTeamIds((current) => current.filter((id) => id !== team.id))}
          />
        ))}
      </motion.svg>
    </div>
  )
}
