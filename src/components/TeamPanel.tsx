import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import type { CSSProperties } from 'react'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import { hasItem } from '../lib/shop'
import type { Transfer } from '../lib/teams'
import type { Team } from '../store/gameStore'
import { MoneyAmount } from './MoneyAmount'
import { PawnIcon } from './Pawn'
import styles from './TeamPanel.module.css'

interface TeamPanelProps {
  teams: Team[]
  currentTeamId?: string
  winnerId?: string
  compact?: boolean
  transfer?: Transfer
  // Shown instead of the team's real money while an animation counts it down.
  shownMoney?: { teamId: string; amount: number }
  // Shown as a shop button on the current team.
  onOpenShop?: () => void
  spotlight?: boolean
  transferTargetTeamId?: string
  transferArrived?: boolean
  transferInFlight?: boolean
  transferSourceTeamId?: string
}

export function TeamPanel({
  teams,
  currentTeamId,
  winnerId,
  compact,
  transfer,
  shownMoney,
  onOpenShop,
  spotlight,
  transferTargetTeamId,
  transferArrived,
  transferInFlight,
  transferSourceTeamId,
}: TeamPanelProps) {
  const t = useT()
  const reducedMotion = useReducedMotion()
  return (
    <LayoutGroup>
      <ul
        className={`${styles.list} ${compact ? styles.compact : ''} ${spotlight ? styles.spotlight : ''} ${winnerId ? styles.results : ''}`}
      >
        {teams.map((team) => (
          <li
            key={team.id}
            data-team-id={team.id}
            data-winner={team.id === winnerId || undefined}
            className={team.id === currentTeamId ? `${styles.team} ${styles.active}` : styles.team}
            aria-current={team.id === currentTeamId ? 'true' : undefined}
            style={{ '--team-color': team.color } as CSSProperties}
          >
            <div className={styles.header}>
              <span className={styles.name} data-long={team.name.length > 12 || undefined}>
                <PawnIcon
                  className={styles.pawn}
                  pawn={team.pawn}
                  color={team.color}
                  equipped={team.equipped}
                  label={t(`pawn.${team.pawn}`)}
                />
                <span className={styles.nameText} title={team.name}>
                  {team.name}
                </span>
                {hasItem(team, 'shield') && (
                  <img
                    className={styles.shield}
                    src={`${import.meta.env.BASE_URL}img/shield.png`}
                    alt={t('team.shield')}
                    title={t('team.shield')}
                  />
                )}
              </span>
              <span className={styles.stats}>
                {!winnerId && ' · '}
                {/* Keyed so switching back to the real amount pops no +/- delta. */}
                {shownMoney?.teamId === team.id ? (
                  <MoneyAmount key="shown" amount={shownMoney.amount} quiet />
                ) : (
                  <MoneyAmount key="real" amount={team.money} />
                )}
                {onOpenShop && team.id === currentTeamId && (
                  <button
                    type="button"
                    className={styles.shop}
                    aria-label={t('shop.open')}
                    title={t('shop.open')}
                    onClick={onOpenShop}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 8h14l-1 13H6z" />
                      <path d="M9 11V7a3 3 0 0 1 6 0v4" />
                    </svg>
                  </button>
                )}
              </span>
            </div>
            {team.players.length > 0 && (
              <div
                role="group"
                className={styles.players}
                aria-label={t('team.players', { players: team.players.join(', ') })}
              >
                {team.players
                  .filter(
                    (player) =>
                      !(
                        transferTargetTeamId === team.id &&
                        !transferArrived &&
                        transfer?.player === player
                      ),
                  )
                  .map((player) => (
                    <motion.span
                      key={player}
                      data-player={player}
                      data-transfer-source={
                        transferSourceTeamId === team.id && transfer?.player === player
                          ? ''
                          : undefined
                      }
                      layoutId={
                        spotlight ||
                        reducedMotion ||
                        (transferArrived &&
                          transfer?.player === player &&
                          transfer.toTeamId === team.id)
                          ? undefined
                          : `player-${player}`
                      }
                      transition={{
                        layout: { duration: gameConfig.animation.drawSettleMs / 1000 },
                      }}
                      className={`${styles.player} ${transfer?.player === player && transfer.toTeamId === team.id ? styles.transferred : ''} ${transferInFlight && transfer?.player === player && transfer.fromTeamId === team.id ? styles.inFlight : ''}`}
                    >
                      {player}
                    </motion.span>
                  ))}
                {transferTargetTeamId === team.id && !transferArrived && (
                  <span
                    className={`${styles.player} ${styles.arrivalTarget}`}
                    data-transfer-target
                    aria-hidden="true"
                  >
                    {transfer?.player}
                  </span>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </LayoutGroup>
  )
}
