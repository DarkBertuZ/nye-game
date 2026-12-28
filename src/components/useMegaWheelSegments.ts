import { useMemo } from 'react'
import { gameConfig } from '../config/game.config'
import type { WheelSegmentDef } from '../config/types'
import { shuffle } from '../lib/random'
import { megaWheelEntries, segmentColor } from '../lib/turn'
import { useSegmentLabel } from './useSegmentLabel'
import type { WheelSegment } from './Wheel'

export interface MegaWheelSegment extends WheelSegment {
  type: WheelSegmentDef['type']
}

// Most segments get no `color`: segmentColor() would make all money the same green.
export function useMegaWheelSegments(
  upgraded = false,
  jackpotWon?: number,
  shuffleKey = 0,
): MegaWheelSegment[] {
  const label = useSegmentLabel()
  return useMemo(
    () =>
      shuffle(
        megaWheelEntries(gameConfig, upgraded).map(({ id, def, weight }) => ({
          id,
          weight,
          type: def.type,
          label: label(def, jackpotWon),
          ...(def.type === 'jackpot'
            ? {
                color: segmentColor(def),
                labelLines: (() => {
                  const jackpotLabel = label(def, jackpotWon)
                  const separator = jackpotLabel.indexOf(' ')
                  return [jackpotLabel.slice(0, separator), jackpotLabel.slice(separator + 1)]
                })(),
              }
            : {}),
          ...(def.type === 'tornado'
            ? {
                color: segmentColor(def),
                image: `${import.meta.env.BASE_URL}img/viking.png`,
                imageSize: 48,
                imageY: -92,
              }
            : {}),
          ...(def.type === 'shield'
            ? {
                color: segmentColor(def),
                image: `${import.meta.env.BASE_URL}img/shield.png`,
                imageSize: 29,
              }
            : {}),
          ...(def.type === 'verdubbelinda' || def.type === 'knockback'
            ? {
                color: def.type === 'verdubbelinda' ? '#ffd166' : segmentColor(def),
                image: `${import.meta.env.BASE_URL}img/${def.type}.png`,
                imageSize: def.type === 'knockback' ? 40 : undefined,
              }
            : {}),
          ...(def.type === 'beena'
            ? {
                color: '#90e0ef',
                image: `${import.meta.env.BASE_URL}img/beena.gif`,
                imageSize: 48,
                imageY: -96,
              }
            : {}),
        })),
      ),
    [label, upgraded, jackpotWon, shuffleKey],
  )
}
