import { useMemo } from 'react'
import { gameConfig } from '../config/game.config'
import { segmentColor, wheelEntries, type WheelKind } from '../lib/turn'
import { useSegmentLabel } from './useSegmentLabel'
import { Wheel } from './Wheel'

interface TurnWheelProps {
  kind: WheelKind
  onResult: (segmentId: string) => void
}

// The positive / negative wheel, built from the config weights.
export function TurnWheel({ kind, onResult }: TurnWheelProps) {
  const label = useSegmentLabel()
  const segments = useMemo(
    () =>
      wheelEntries(kind, gameConfig).map(({ id, def, weight }) => ({
        id,
        weight,
        color: segmentColor(def),
        label: label(def),
      })),
    [kind, label],
  )
  return <Wheel segments={segments} onResult={(segment) => onResult(segment.id)} />
}
