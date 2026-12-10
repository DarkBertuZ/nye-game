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
  onRoll: () => void
  onRollEnd: () => void
  onEndTurn: () => void
}

export function TurnControls({ turn, team, onRoll, onRollEnd, onEndTurn }: TurnControlsProps) {
  const t = useT()
  const label = useSegmentLabel()
  const { currencySymbol, moneyTileReward } = gameConfig.economy
  const def = (gameConfig.wheelSegments as Record<string, WheelSegmentDef | undefined>)[
    turn.segmentId ?? ''
  ]

  return (
    <div className={styles.controls} data-turn-controls>
      <Die value={turn.roll} rolling={turn.step === 'rolling'} onRollEnd={onRollEnd} />
      {turn.step === 'preRoll' && (
        <button className="btn large" onClick={onRoll}>
          {t('turn.roll')}
        </button>
      )}
      {turn.step === 'question' && <p className={styles.message}>{t('turn.question')}</p>}
      {turn.step === 'postTile' && (
        <>
          {turn.message && (
            <p className={styles.message}>
              {t(turn.message, {
                position: team.position,
                amount: `${currencySymbol}${moneyTileReward}`,
                result: def ? label(def) : '',
              })}
            </p>
          )}
          <button className="btn large" onClick={onEndTurn}>
            {t('turn.endTurn')}
          </button>
        </>
      )}
    </div>
  )
}
