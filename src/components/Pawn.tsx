import { useId } from 'react'
import type { CosmeticId, EquippedCosmetics, FaceId, HatId, PawnId } from '../config/types'
import { FACE_ANCHORS, FACES, HATS, PAWNS } from '../data/pawns'

interface PawnProps {
  pawn: PawnId
  color: string
  equipped?: EquippedCosmetics
}

const isHat = (id: CosmeticId | undefined): id is HatId => id !== undefined && id in HATS
const isFace = (id: CosmeticId | undefined): id is FaceId => id !== undefined && id in FACES

// SVG group with the pawn's feet at (0, 0); 40 wide, up to ~85 high with a hat.
export function Pawn({ pawn, color, equipped }: PawnProps) {
  const { art, hat: anchor } = PAWNS[pawn]
  const faceAnchor = FACE_ANCHORS[pawn]
  const goldId = useId()
  const { head, face, skin } = equipped ?? {}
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
      {skin === 'golden-pawn' ? (
        <>
          <defs>
            <filter id={goldId} colorInterpolationFilters="sRGB">
              <feColorMatrix values="0.24 0.55 0.10 0 0.22  0.18 0.45 0.08 0 0.10  0.05 0.14 0.02 0 0  0 0 0 1 0" />
            </filter>
          </defs>
          <g filter={`url(#${goldId})`} data-cosmetic={skin}>
            {art()}
          </g>
        </>
      ) : (
        art()
      )}
      {isFace(face) && (
        <g
          data-cosmetic={face}
          transform={`translate(${faceAnchor.x} ${faceAnchor.y}) rotate(${faceAnchor.rotate ?? 0}) scale(${faceAnchor.scale})`}
        >
          {FACES[face]()}
        </g>
      )}
      {isHat(head) && (
        <g
          data-cosmetic={head}
          transform={`translate(${anchor.x} ${anchor.y}) rotate(${anchor.rotate}) scale(${anchor.scale})`}
        >
          {HATS[head]()}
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

interface CosmeticIconProps {
  cosmetic: CosmeticId
  className?: string
}

export function CosmeticIcon({ cosmetic, className }: CosmeticIconProps) {
  if (cosmetic === 'golden-pawn') {
    return (
      <PawnIcon
        pawn="oliebol"
        color="#ffd60a"
        equipped={{ skin: cosmetic }}
        className={className}
      />
    )
  }

  const isFaceCosmetic = isFace(cosmetic)
  return (
    <svg
      className={className}
      viewBox={isFaceCosmetic ? '-15 -10 30 26' : '-16 -28 32 34'}
      aria-hidden="true"
    >
      {isFaceCosmetic ? FACES[cosmetic]() : HATS[cosmetic as HatId]()}
    </svg>
  )
}
