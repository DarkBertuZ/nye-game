import { useCallback } from 'react'
import { gameConfig } from '../config/game.config'
import type { WheelSegmentDef } from '../config/types'
import { useT } from '../i18n/useT'
import { canTransfer } from '../lib/teams'
import { segmentLabelKey } from '../lib/turn'
import { useGameStore } from '../store/gameStore'

// Translated label for a wheel segment (e.g. "+2", "-ƒ1000", "Bankcorrupt").
// `jackpotWon` replaces the current jackpot, which is already reset once it is won.
export function useSegmentLabel() {
  const t = useT()
  const jackpot = useGameStore((state) => state.jackpot)
  const teams = useGameStore((state) => state.teams)
  const teamIndex = useGameStore((state) => state.currentTeamIndex)
  return useCallback(
    (def: WheelSegmentDef, jackpotWon = jackpot) => {
      if (
        (def.type === 'steal-player' || def.type === 'lose-player') &&
        !canTransfer(teams, teamIndex, def.type)
      ) {
        return t('wheel.swapPlayer')
      }
      const { key, params } = segmentLabelKey(def, gameConfig.economy.currencySymbol, jackpotWon)
      return t(key, params)
    },
    [t, jackpot, teams, teamIndex],
  )
}
