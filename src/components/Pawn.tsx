import type { CosmeticId, HatId, PawnId } from '../config/types'
import { HATS, PAWNS } from '../data/pawns'

interface PawnProps {
  pawn: PawnId
  color: string
  hat?: CosmeticId
}

const isHat = (id: CosmeticId | undefined): id is HatId => id !== undefined && id in HATS

// SVG group with the pawn's feet at (0, 0); 40 wide, up to ~85 high with a hat.
export function Pawn({ pawn, color, hat }: PawnProps) {
  const { art, hat: anchor } = PAWNS[pawn]
  return (
    <g transform="translate(-20 -60)">
      <ellipse
        cx={20}
        cy={56}
        rx={17}
        ry={4.5}
        fill={color}
        stroke="rgb(0 0 0 / 0.4)"
        strokeWidth={1.5}
      />
      <ellipse cx={20} cy={53.5} rx={13} ry={3} fill={color} stroke="#fff" strokeOpacity={0.6} />
      {art()}
      {isHat(hat) && (
        <g
          transform={`translate(${anchor.x} ${anchor.y}) rotate(${anchor.rotate}) scale(${anchor.scale})`}
        >
          {HATS[hat]()}
        </g>
      )}
    </g>
  )
}

interface PawnIconProps extends PawnProps {
  className?: string
  label?: string
}

export function PawnIcon({ className, label, ...pawn }: PawnIconProps) {
  return (
    <svg
      className={className}
      viewBox="-26 -88 52 92"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <Pawn {...pawn} />
    </svg>
  )
}
