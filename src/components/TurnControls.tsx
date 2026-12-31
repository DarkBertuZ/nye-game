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
  transferNames?: { player: string; returnPlayer: string; from: string; to: string }
  // The team whose shield stopped the wheel, and the result it stopped.
  shieldBlock?: { team: string; result: string }
  onRoll: () => void
  onRollEnd: () => void
  onEndTurn: () => void
}

export function TurnControls({
  turn,
  team,
  transferNames,
  shieldBlock,
  onRoll,
  onRollEnd,
  onEndTurn,
}: TurnControlsProps) {
  const t = useT()
  const label = useSegmentLabel()
  const doubleRollTurns = team.doubleRollTurns ?? 0
  const { currencySymbol, moneyTileReward } = gameConfig.economy
  const card = gameConfig.chanceCards.find(({ id }) => id === turn.chanceCardId)
  const amount = card && 'amount' in card ? card.amount : moneyTileReward
  const def = (gameConfig.wheelSegments as Record<string, WheelSegmentDef | undefined>)[
    turn.segmentId ?? ''
  ]

  return (
    <div className={`${styles.controls} ${turn.transfer ? styles.compact : ''}`} data-turn-controls>
      {!turn.transfer && (
        <Die
          value={turn.roll ?? turn.firstRoll}
          color={team.color}
          rolling={turn.step === 'rolling'}
          onRollEnd={onRollEnd}
          onClick={turn.step === 'preRoll' ? onRoll : undefined}
          compact={turn.step === 'question' || turn.step === 'postTile'}
          max={team.stungTurns ? gameConfig.sting.dieMax : undefined}
        />
      )}
      {turn.step === 'preRoll' && team.backwardNextTurn && (
        <p className={styles.message}>{t('turn.backward')}</p>
      )}
      {turn.step === 'preRoll' && team.doubleNextRoll && (
        <p className={styles.message}>{t('turn.verdubbelinda')}</p>
      )}
      {turn.step === 'preRoll' && doubleRollTurns > 0 && (
        <p className={styles.message} role="status">
          {turn.firstRoll === undefined
            ? t('turn.doubleRoll', { turns: doubleRollTurns })
            : t('turn.rollAgain', { first: turn.firstRoll })}
        </p>
      )}
      {turn.step === 'moving' && turn.firstRoll !== undefined && turn.roll !== undefined && (
        <p className={styles.message} role="status">
          {turn.firstRoll} + {turn.roll} = {turn.firstRoll + turn.roll}
        </p>
      )}
      {turn.step === 'moving' && turn.doubled && turn.roll !== undefined && (
        <p className={styles.message} role="status">
          {(turn.firstRoll ?? 0) + turn.roll} × 2 = {((turn.firstRoll ?? 0) + turn.roll) * 2}
        </p>
      )}
      {turn.step === 'question' && <p className={styles.message}>{t('turn.question')}</p>}
      {turn.step === 'postTile' && (
        <>
          {turn.message && (
            <p className={styles.message} role="status">
              {t(turn.message, {
                ...transferNames,
                team: turn.swappedWith ?? '',
                position: team.position,
                amount: `${currencySymbol}${amount}`,
                result: def ? label(def, turn.jackpotWon) : '',
                ...shieldBlock,
              })}
            </p>
          )}
          <button className="btn" onClick={onEndTurn}>
            {t('turn.endTurn')}
          </button>
        </>
      )}
    </div>
  )
}
