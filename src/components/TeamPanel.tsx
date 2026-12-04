import type { CSSProperties } from 'react'
import type { Team } from '../store/gameStore'
import styles from './TeamPanel.module.css'

interface TeamPanelProps {
  teams: Team[]
  currentTeamId?: string
}

export function TeamPanel({ teams, currentTeamId }: TeamPanelProps) {
  return (
    <ul className={styles.list}>
      {teams.map((team) => (
        <li
          key={team.id}
          className={team.id === currentTeamId ? `${styles.team} ${styles.active}` : styles.team}
          style={{ '--team-color': team.color } as CSSProperties}
        >
          <span className={styles.name}>{team.name}</span>
          <span className={styles.stats}>
            Tile {team.position} · {team.score} pts
          </span>
        </li>
      ))}
    </ul>
  )
}
