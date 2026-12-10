import { gameConfig } from '../config/game.config'
import type { WheelSegmentDef } from '../config/types'
import { useT } from '../i18n/useT'
import type { Team, Turn } from '../store/gameStore'
import { Die } from './Die'
import styles from './TurnControls.module.css'
import { useSegmentLabel } from './useSegmentLabel'

interface TurnControlsProps {
  turn: Turn
  team: Team
  transferNames?: { player: string; from: string; to: string }
  onRoll: () => void
  onRollEnd: () => void
  onEndTurn: () => void
  onOpenShop?: () => void
}

export function TurnControls({
  turn,
  team,
  transferNames,
  onRoll,
  onRollEnd,
  onEndTurn,
  onOpenShop,
}: TurnControlsProps) {
  const t = useT()
  const label = useSegmentLabel()
  const { currencySymbol, moneyTileReward } = gameConfig.economy
  const def = (gameConfig.wheelSegments as Record<string, WheelSegmentDef | undefined>)[
    turn.segmentId ?? ''
  ]
  const shopButton = onOpenShop && (
    <button className="btn secondary" onClick={onOpenShop}>
      {t('shop.open')}
    </button>
  )

  return (
    <div className={`${styles.controls} ${turn.transfer ? styles.compact : ''}`} data-turn-controls>
      {!turn.transfer && (
        <Die value={turn.roll} rolling={turn.step === 'rolling'} onRollEnd={onRollEnd} />
      )}
      {turn.step === 'preRoll' && (
        <div className={styles.actions}>
          <button className="btn large" onClick={onRoll}>
            {t('turn.roll')}
          </button>
          {shopButton}
        </div>
      )}
      {turn.step === 'question' && <p className={styles.message}>{t('turn.question')}</p>}
      {turn.step === 'postTile' && (
        <>
          {turn.message && (
            <p className={styles.message} role="status">
              {t(turn.message, {
                ...transferNames,
                position: team.position,
                amount: `${currencySymbol}${moneyTileReward}`,
                result: def ? label(def) : '',
              })}
            </p>
          )}
          <div className={styles.actions}>
            <button className={turn.transfer ? 'btn' : 'btn large'} onClick={onEndTurn}>
              {t('turn.endTurn')}
            </button>
            {shopButton}
          </div>
        </>
      )}
    </div>
  )
}
