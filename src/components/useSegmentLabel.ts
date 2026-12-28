import { useCallback } from 'react'
import { gameConfig } from '../config/game.config'
import type { WheelSegmentDef } from '../config/types'
import { useT } from '../i18n/useT'
import { segmentLabelKey } from '../lib/turn'
import { useGameStore } from '../store/gameStore'

// Translated label for a wheel segment (e.g. "+2", "-ƒ1000", "Bankcorrupt").
// `jackpotWon` replaces the current jackpot, which is already reset once it is won.
export function useSegmentLabel() {
  const t = useT()
  const jackpot = useGameStore((state) => state.jackpot)
  return useCallback(
    (def: WheelSegmentDef, jackpotWon = jackpot) => {
      const { key, params } = segmentLabelKey(def, gameConfig.economy.currencySymbol, jackpotWon)
      return t(key, params)
    },
    [t, jackpot],
  )
}
