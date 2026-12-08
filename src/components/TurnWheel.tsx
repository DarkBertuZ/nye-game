import { useMemo, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { shuffle } from '../lib/random'
import { segmentColor, wheelEntries, type WheelKind } from '../lib/turn'
import { useSegmentLabel } from './useSegmentLabel'
import { Wheel } from './Wheel'

interface TurnWheelProps {
  kind: WheelKind
  onResult: (segmentId: string) => void
}

// The positive / negative wheel, built from the config weights.
// Every new wheel gets a random segment order; it stays fixed while it is shown.
export function TurnWheel({ kind, onResult }: TurnWheelProps) {
  const label = useSegmentLabel()
  const [entries] = useState(() => shuffle(wheelEntries(kind, gameConfig)))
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
  return <Wheel segments={segments} onResult={(segment) => onResult(segment.id)} />
}
