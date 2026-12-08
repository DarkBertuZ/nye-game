import { useCallback } from 'react'
import { gameConfig } from '../config/game.config'
import type { WheelSegmentDef } from '../config/types'
import { useT } from '../i18n/useT'
import { segmentLabelKey } from '../lib/turn'

// Translated label for a wheel segment (e.g. "+2", "-ƒ1000", "Bankroet").
export function useSegmentLabel() {
  const t = useT()
  return useCallback(
    (def: WheelSegmentDef) => {
      const { key, params } = segmentLabelKey(def, gameConfig.economy.currencySymbol)
      return t(key, params)
    },
    [t],
  )
}
