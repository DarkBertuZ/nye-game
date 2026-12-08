import type { JSX } from 'react'
import type { FaceId, HatId, PawnId } from '../config/types'

// Pawn art lives in a 40 x 60 box with the object standing on the base at y ~53.
// Hats are drawn with their bottom centre at (0, 0). Art functions are called, not
// rendered as components.

const OUTLINE = '#2b2d42'
const line = { stroke: OUTLINE, strokeWidth: 1.2, strokeLinejoin: 'round' } as const

export interface PawnDef {
  id: PawnId
  art: () => JSX.Element
  // Where the hat sits: on top of the object, a bit sunk in and tilted.
  hat: { x: number; y: number; rotate: number; scale: number }
}

function oliebol() {
  return (
    <>
      <circle cx={20} cy={40} r={13} fill="#b5652a" {...line} />
      <circle cx={12} cy={34} r={5.5} fill="#c47a3a" {...line} />
      <circle cx={28} cy={33} r={5.5} fill="#c47a3a" {...line} />
      <circle cx={20} cy={30} r={6} fill="#c47a3a" {...line} />
      {[
        [15, 44],
        [25, 42],
        [20, 48],
        [29, 46],
      ].map(([cx, cy]) => (
        <ellipse key={cx} cx={cx} cy={cy} rx={1.6} ry={1.2} fill="#4a1c0a" />
      ))}
      <path d="M8 33 Q12 24 20 24 Q28 24 32 33 Q27 29 20 30 Q13 29 8 33 Z" fill="#fffdf6" />
      <circle cx={12} cy={38} r={0.9} fill="#fffdf6" />
      <circle cx={27} cy={37} r={0.9} fill="#fffdf6" />
    </>
  )
}

function champagne() {
  return (
    <>
      <path
        d="M12 53 L12 30 Q12 22 17 18 L17 9 L23 9 L23 18 Q28 22 28 30 L28 53 Z"
        fill="#1e5631"
        {...line}
      />
      <path d="M16.5 4 L23.5 4 L23.5 16 L16.5 16 Z" fill="#e0a800" {...line} />
      <rect x={17.5} y={1} width={5} height={4} rx={1.5} fill="#c9a66b" {...line} />
      <rect x={13.5} y={34} width={13} height={10} rx={1.5} fill="#f8f1d8" {...line} />
      <path
        d="M20 36.5 L21 38.6 L23.2 38.8 L21.5 40.2 L22 42.4 L20 41.2 L18 42.4 L18.5 40.2 L16.8 38.8 L19 38.6 Z"
        fill="#e0a800"
      />
      <path d="M15 27 L15 49" stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
    </>
  )
}

function rocket() {
  return (
    <>
      <rect x={19} y={36} width={2} height={17} fill="#8d5a2b" />
      <path d="M14 30 L7 41 L14 38 Z" fill="#457b9d" {...line} />
      <path d="M26 30 L33 41 L26 38 Z" fill="#457b9d" {...line} />
      <rect x={14} y={12} width={12} height={27} rx={2} fill="#e63946" {...line} />
      <rect x={14.6} y={19} width={10.8} height={4} fill="#fff" />
      <rect x={14.6} y={28} width={10.8} height={4} fill="#fff" />
      <path d="M13 13 L20 1 L27 13 Z" fill="#ffd60a" {...line} />
    </>
  )
}

function clock() {
  return (
    <>
      <path
        d="M11 47 L7 53 M29 47 L33 53"
        stroke={OUTLINE}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <circle cx={9} cy={19} r={6} fill="#ffd60a" {...line} />
      <circle cx={31} cy={19} r={6} fill="#ffd60a" {...line} />
      <circle cx={20} cy={34} r={15} fill="#e63946" {...line} />
      <circle cx={20} cy={34} r={12} fill="#fff" {...line} />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1={20}
          y1={23.5}
          x2={20}
          y2={i % 3 === 0 ? 25.5 : 24.5}
          stroke={OUTLINE}
          strokeWidth={1}
          transform={`rotate(${i * 30} 20 34)`}
        />
      ))}
      <line
        x1={20}
        y1={34}
        x2={20}
        y2={26}
        stroke={OUTLINE}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <line
        x1={20}
        y1={34}
        x2={20}
        y2={28.5}
        stroke={OUTLINE}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <circle cx={20} cy={34} r={1.5} fill="#e63946" />
    </>
  )
}

function snowman() {
  return (
    <>
      <circle cx={20} cy={41} r={12} fill="#fff" {...line} />
      <circle cx={20} cy={21} r={9} fill="#fff" {...line} />
      <circle cx={20} cy={37} r={1.6} fill={OUTLINE} />
      <circle cx={20} cy={44} r={1.6} fill={OUTLINE} />
      <rect x={22} y={29} width={4} height={10} rx={1} fill="#e63946" {...line} />
      <path d="M12 27.5 Q20 31.5 28 27.5 L28 31 Q20 35 12 31 Z" fill="#e63946" {...line} />
      <circle cx={17} cy={19} r={1.3} fill={OUTLINE} />
      <circle cx={23} cy={19} r={1.3} fill={OUTLINE} />
      <path d="M20 21.5 L28 23 L20 24.5 Z" fill="#fb8500" />
    </>
  )
}

function bauble() {
  return (
    <>
      <circle cx={20} cy={8} r={3.5} fill="none" stroke="#e0a800" strokeWidth={2} />
      <circle cx={20} cy={34} r={17} fill="#c1121f" {...line} />
      <path d="M3.5 31 Q20 39 36.5 31" stroke="#ffd60a" strokeWidth={3} fill="none" />
      <path d="M4.5 39 Q20 46 35.5 39" stroke="#ffd60a" strokeWidth={1.5} fill="none" />
      <ellipse
        cx={12}
        cy={25}
        rx={3.5}
        ry={6}
        fill="#fff"
        opacity={0.45}
        transform="rotate(30 12 25)"
      />
      <rect x={15.5} y={11} width={9} height={6} rx={1} fill="#e0a800" {...line} />
    </>
  )
}

function gingerbread() {
  const limbs = 'M14 24 L6 30 M26 24 L34 30 M16.5 36 L13 50 M23.5 36 L27 50'
  return (
    <>
      <path d={limbs} stroke={OUTLINE} strokeWidth={8.4} strokeLinecap="round" />
      <path d={limbs} stroke="#b5652a" strokeWidth={6} strokeLinecap="round" />
      <rect x={13} y={19} width={14} height={20} rx={5} fill="#b5652a" {...line} />
      <circle cx={20} cy={13} r={8} fill="#b5652a" {...line} />
      <path d="M15 21 L15 36 M25 21 L25 36" stroke="#b5652a" strokeWidth={3} />
      <circle cx={20} cy={25} r={1.5} fill="#fff" />
      <circle cx={20} cy={31} r={1.5} fill="#e63946" />
      <path
        d="M7.5 27.5 L9 30.5 M32.5 27.5 L31 30.5"
        stroke="#fff"
        strokeWidth={1.2}
        strokeLinecap="round"
      />
      <circle cx={17} cy={12} r={1.3} fill="#fff" />
      <circle cx={23} cy={12} r={1.3} fill="#fff" />
    </>
  )
}

function stocking() {
  return (
    <>
      <path
        d="M14 14 L28 14 L28 37 Q28 42 33 44 Q38 46 36.5 50.5 Q34.5 54.5 28 52.5 L18 48.5 Q12 46 13.5 40 Z"
        fill="#c1121f"
        {...line}
      />
      <path d="M14 24 L28 24 L28 27 L14 27 Z M14 31 L28 31 L28 34 L14 34 Z" fill="#2a9d8f" />
      <path d="M29.5 44.5 Q35 45 36.5 50.5 Q35 54 29.5 52.8 Z" fill="#fff" opacity={0.9} />
      <rect x={12} y={7} width={18} height={9} rx={3} fill="#fff" {...line} />
    </>
  )
}

export const PAWNS: Record<PawnId, PawnDef> = {
  oliebol: { id: 'oliebol', art: oliebol, hat: { x: 21, y: 28, rotate: -12, scale: 1 } },
  champagne: { id: 'champagne', art: champagne, hat: { x: 20, y: 5, rotate: 14, scale: 0.8 } },
  rocket: { id: 'rocket', art: rocket, hat: { x: 20, y: 6, rotate: -15, scale: 0.8 } },
  clock: { id: 'clock', art: clock, hat: { x: 20, y: 22, rotate: 10, scale: 1 } },
  snowman: { id: 'snowman', art: snowman, hat: { x: 20, y: 15, rotate: -10, scale: 0.9 } },
  bauble: { id: 'bauble', art: bauble, hat: { x: 20, y: 10, rotate: 12, scale: 0.9 } },
  gingerbread: {
    id: 'gingerbread',
    art: gingerbread,
    hat: { x: 20, y: 8, rotate: -14, scale: 0.85 },
  },
  stocking: { id: 'stocking', art: stocking, hat: { x: 21, y: 10, rotate: 12, scale: 1 } },
}

export const PAWN_IDS = Object.keys(PAWNS) as PawnId[]

export const FACE_ANCHORS: Record<
  PawnId,
  { x: number; y: number; scale: number; rotate?: number }
> = {
  oliebol: { x: 20, y: 36, scale: 0.95 },
  champagne: { x: 20, y: 36, scale: 0.62 },
  rocket: { x: 20, y: 23, scale: 0.65 },
  clock: { x: 20, y: 30, scale: 0.95 },
  snowman: { x: 20, y: 19, scale: 0.8 },
  bauble: { x: 20, y: 30, scale: 1.13 },
  gingerbread: { x: 20, y: 12, scale: 0.74 },
  stocking: { x: 21, y: 23, scale: 0.72, rotate: -8 },
}

function sunglasses() {
  return (
    <g>
      <path d="M-11 -2h22" stroke={OUTLINE} strokeWidth={2} strokeLinecap="round" />
      <path d="M-10 -4h8v4a4 4 0 0 1 -8 0z M2 -4h8v4a4 4 0 0 1 -8 0z" fill="#14213d" {...line} />
      <path d="M-8 0l3 -2 M4 0l3 -2" stroke="#9adeff" strokeWidth={1.2} strokeLinecap="round" />
    </g>
  )
}

function mustache() {
  return (
    <path
      d="M0 6 C-4 1 -6 8 -11 4 C-10 11 -4 12 0 8 C4 12 10 11 11 4 C6 8 4 1 0 6Z"
      fill="#261812"
      stroke="#fff1ce"
      strokeWidth={0.9}
    />
  )
}

export const FACES: Record<FaceId, () => JSX.Element> = { sunglasses, mustache }

function partyHat() {
  return (
    <>
      <path d="M-10 0 L0 -24 L10 0 Z" fill="#7b2cbf" {...line} />
      <circle cx={-3} cy={-6} r={1.6} fill="#ffd60a" />
      <circle cx={3} cy={-11} r={1.6} fill="#4cc9f0" />
      <circle cx={-1} cy={-17} r={1.4} fill="#ffd60a" />
      <ellipse cx={0} cy={0} rx={11} ry={2.5} fill="#ffd60a" {...line} />
      <circle cx={0} cy={-24} r={3.5} fill="#fff" {...line} />
    </>
  )
}

function topHat() {
  return (
    <>
      <rect x={-8} y={-21} width={16} height={20} rx={1.5} fill="#1b1b2f" {...line} />
      <rect x={-7.4} y={-7} width={14.8} height={4} fill="#c1121f" />
      <circle cx={5} cy={-5} r={1.5} fill="#e63946" stroke="#fff" strokeWidth={0.5} />
      <ellipse cx={0} cy={-1} rx={13} ry={3} fill="#1b1b2f" {...line} />
      <ellipse cx={0} cy={-21} rx={7.4} ry={1.6} fill="#3a3a5a" />
    </>
  )
}

function crown() {
  return (
    <>
      <path
        d="M-11 0 L-12 -14 L-6 -8 L0 -17 L6 -8 L12 -14 L11 0 Z"
        fill="#ffd60a"
        stroke="#b08900"
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <circle cx={-12} cy={-14} r={1.8} fill="#e63946" />
      <circle cx={0} cy={-17} r={1.8} fill="#e63946" />
      <circle cx={12} cy={-14} r={1.8} fill="#e63946" />
      <circle cx={0} cy={-4.5} r={2} fill="#4cc9f0" />
    </>
  )
}

export const HATS: Record<HatId, () => JSX.Element> = {
  'party-hat': partyHat,
  'top-hat': topHat,
  crown,
}

export const HAT_IDS = Object.keys(HATS) as HatId[]
