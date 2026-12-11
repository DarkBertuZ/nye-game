import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import type { CSSProperties } from 'react'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import type { Transfer } from '../lib/teams'
import type { Team } from '../store/gameStore'
import { MoneyAmount } from './MoneyAmount'
import { PawnIcon } from './Pawn'
import styles from './TeamPanel.module.css'

interface TeamPanelProps {
  teams: Team[]
  currentTeamId?: string
  compact?: boolean
  transfer?: Transfer
  // Shown instead of the team's real money while an animation counts it down.
  shownMoney?: { teamId: string; amount: number }
  // Shown as a shop button on the current team.
  onOpenShop?: () => void
}

export function TeamPanel({
  teams,
  currentTeamId,
  compact,
  transfer,
  shownMoney,
  onOpenShop,
}: TeamPanelProps) {
  const t = useT()
  const reducedMotion = useReducedMotion()
  return (
    <LayoutGroup>
      <ul className={`${styles.list} ${compact ? styles.compact : ''}`}>
        {teams.map((team) => (
          <li
            key={team.id}
            data-team-id={team.id}
            className={team.id === currentTeamId ? `${styles.team} ${styles.active}` : styles.team}
            aria-current={team.id === currentTeamId ? 'true' : undefined}
            style={{ '--team-color': team.color } as CSSProperties}
          >
            <div className={styles.header}>
              <span className={styles.name}>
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
              </span>
              <span className={styles.stats}>
                {t('team.position', { position: team.position })}
                {' · '}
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
                {team.players.map((player) => (
                  <motion.span
                    key={player}
                    layoutId={reducedMotion ? undefined : `player-${player}`}
                    transition={{ layout: { duration: gameConfig.animation.drawSettleMs / 1000 } }}
                    className={`${styles.player} ${transfer?.player === player && transfer.toTeamId === team.id ? styles.transferred : ''}`}
                  >
                    {player}
                  </motion.span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </LayoutGroup>
  )
}
