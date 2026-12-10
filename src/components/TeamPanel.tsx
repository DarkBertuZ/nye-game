import type { CSSProperties } from 'react'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import type { Team } from '../store/gameStore'
import { PawnIcon } from './Pawn'
import styles from './TeamPanel.module.css'

interface TeamPanelProps {
  teams: Team[]
  currentTeamId?: string
}

export function TeamPanel({ teams, currentTeamId }: TeamPanelProps) {
  const t = useT()
  return (
    <ul className={styles.list}>
      {teams.map((team) => (
        <li
          key={team.id}
          data-team-id={team.id}
          className={team.id === currentTeamId ? `${styles.team} ${styles.active}` : styles.team}
          style={{ '--team-color': team.color } as CSSProperties}
        >
          <div className={styles.header}>
            <span className={styles.name}>
              <PawnIcon
                className={styles.pawn}
                pawn={team.pawn}
                color={team.color}
                hat={team.equipped.head}
                label={t(`pawn.${team.pawn}`)}
              />
              {team.name}
            </span>
            <span className={styles.stats}>
              {t('team.stats', {
                position: team.position,
                money: `${gameConfig.economy.currencySymbol}${team.money}`,
              })}
            </span>
          </div>
          {team.players.length > 0 && (
            <span className={styles.players}>
              {t('team.players', { players: team.players.join(', ') })}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}
