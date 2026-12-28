import { useMemo } from 'react'
import { gameConfig } from '../config/game.config'
import type { WheelSegmentDef } from '../config/types'
import { megaWheelEntries, segmentColor } from '../lib/turn'
import { useSegmentLabel } from './useSegmentLabel'
import type { WheelSegment } from './Wheel'

export interface MegaWheelSegment extends WheelSegment {
  type: WheelSegmentDef['type']
}

// Most segments get no `color`: segmentColor() would make all money the same green.
export function useMegaWheelSegments(upgraded = false, jackpotWon?: number): MegaWheelSegment[] {
  const label = useSegmentLabel()
  return useMemo(
    () =>
      megaWheelEntries(gameConfig, upgraded).map(({ id, def, weight }) => ({
        id,
        weight,
        type: def.type,
        label: label(def, jackpotWon),
        ...(def.type === 'jackpot' ? { color: segmentColor(def) } : {}),
        ...(def.type === 'verdubbelinda'
          ? { color: '#ffd166', image: `${import.meta.env.BASE_URL}img/verdubbelinda.png` }
          : {}),
        ...(def.type === 'beena'
          ? { color: '#90e0ef', image: `${import.meta.env.BASE_URL}img/beena.gif` }
          : {}),
      })),
    [label, upgraded, jackpotWon],
  )
}
