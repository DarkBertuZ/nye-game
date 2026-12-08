import { useMemo, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { shuffle } from '../lib/random'
import type { TransferContext } from '../lib/teams'
import { segmentColor, wheelEntries, type WheelKind } from '../lib/turn'
import { useSegmentLabel } from './useSegmentLabel'
import { Wheel } from './Wheel'

interface TurnWheelProps {
  kind: WheelKind
  context: TransferContext
  resolved?: boolean
  onResult: (segmentId: string) => void
}

// The positive / negative wheel, built from the config weights.
// Every new wheel gets a random segment order; it stays fixed while it is shown.
export function TurnWheel({ kind, context, resolved, onResult }: TurnWheelProps) {
  const label = useSegmentLabel()
  const [entries] = useState(() => shuffle(wheelEntries(kind, gameConfig, context)))
  const segments = useMemo(
    () =>
      entries.map(({ id, def, weight }) => ({
        id,
        weight,
        color: segmentColor(def),
        label: label(def),
      })),
    [entries, label],
  )
  return (
    <Wheel
      sidebar
      resolved={resolved}
      segments={segments}
      onResult={(segment) => onResult(segment.id)}
    />
  )
}
