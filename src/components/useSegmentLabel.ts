import { useCallback } from 'react'
import { gameConfig } from '../config/game.config'
import type { WheelSegmentDef } from '../config/types'
import { useT } from '../i18n/useT'
import { segmentLabel } from '../lib/turn'

// Translated label for a wheel segment (e.g. "+2", "-ƒ1000", "Bankroet").
export function useSegmentLabel() {
  const t = useT()
  return useCallback(
    (def: WheelSegmentDef) =>
      segmentLabel(def, gameConfig.economy.currencySymbol, {
        move: '',
        money: '',
        bankrupt: t('wheel.bankrupt'),
        nothing: t('wheel.nothing'),
        'steal-player': t('wheel.stealPlayer'),
        'lose-player': t('wheel.losePlayer'),
      }),
    [t],
  )
}
