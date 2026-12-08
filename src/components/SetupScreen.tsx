import { useMemo, useState, type CSSProperties } from 'react'
import { useT } from '../i18n/useT'
import {
  MIN_PLAYERS,
  MIN_TEAMS,
  TEAM_PRESETS,
  defaultTeamCount,
  distributePlayers,
  maxTeamCount,
  rotateToStarter,
} from '../lib/setup'
import type { GameSetup } from '../store/gameStore'
import styles from './SetupScreen.module.css'
import { Wheel } from './Wheel'

type Step = 'players' | 'count' | 'teams' | 'starter'

interface SetupScreenProps {
  onStart: (setup: GameSetup) => void
}

// players -> team count -> distribution / names -> who starts -> start.
// The draft lives in component state; a refresh during setup starts over.
export function SetupScreen({ onStart }: SetupScreenProps) {
  const t = useT()
  const [step, setStep] = useState<Step>('players')
  const [players, setPlayers] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [teamCount, setTeamCount] = useState(MIN_TEAMS)
  const [groups, setGroups] = useState<string[][]>([])
  // Names typed by the user; an empty entry falls back to the (translated) colour name.
  const [nameOverrides, setNameOverrides] = useState<string[]>([])
  const [starter, setStarter] = useState<number | null>(null)

  const teamNames = useMemo(
    () => groups.map((_, i) => nameOverrides[i]?.trim() || t(TEAM_PRESETS[i].colorKey)),
    [groups, nameOverrides, t],
  )
  const segments = useMemo(
    () =>
      teamNames.map((name, i) => ({
        id: `team-${i}`,
        label: name,
        color: TEAM_PRESETS[i].color,
        weight: 1,
      })),
    [teamNames],
  )

  const addPlayer = () => {
    const name = draft.trim()
    if (!name) return
    const exists = players.some((player) => player.toLowerCase() === name.toLowerCase())
    if (!exists) setPlayers([...players, name])
    setDraft('')
  }

  const goToCount = () => {
    setTeamCount(defaultTeamCount(players.length))
    setStep('count')
  }

  const goToTeams = () => {
    setGroups(distributePlayers(players, teamCount))
    setNameOverrides([])
    setStep('teams')
  }

  const goToStarter = () => {
    setStarter(null)
    setStep('starter')
  }

  const start = () => {
    if (starter === null) return
    const teams = groups.map((teamPlayers, i) => ({
      name: teamNames[i],
      color: TEAM_PRESETS[i].color,
      players: teamPlayers,
    }))
    onStart({ teams: rotateToStarter(teams, starter) })
  }

  return (
    <main className={styles.setup}>
      {step === 'players' && (
        <>
          <h2 className={styles.headline}>{t('setup.playersTitle')}</h2>
          <div className={styles.row}>
            <input
              className={styles.input}
              value={draft}
              placeholder={t('setup.playerPlaceholder')}
              aria-label={t('setup.playerPlaceholder')}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') addPlayer()
              }}
            />
            <button className="btn secondary" onClick={addPlayer}>
              {t('setup.addPlayer')}
            </button>
          </div>
          <ul className={styles.chips} aria-label={t('setup.playerList')}>
            {players.map((player) => (
              <li key={player} className={styles.chip}>
                {player}
                <button
                  className={styles.remove}
                  aria-label={t('setup.removePlayer', { name: player })}
                  onClick={() => setPlayers(players.filter((p) => p !== player))}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          {players.length < MIN_PLAYERS && (
            <p className="muted">{t('setup.minPlayers', { count: MIN_PLAYERS })}</p>
          )}
          <button className="btn large" disabled={players.length < MIN_PLAYERS} onClick={goToCount}>
            {t('setup.next')}
          </button>
        </>
      )}

      {step === 'count' && (
        <>
          <h2 className={styles.headline}>{t('app.teamCountQuestion')}</h2>
          <div className={styles.row}>
            {Array.from(
              { length: maxTeamCount(players.length) - MIN_TEAMS + 1 },
              (_, i) => i + MIN_TEAMS,
            ).map((count) => (
              <button
                key={count}
                className={count === teamCount ? 'btn large' : 'btn large secondary'}
                aria-pressed={count === teamCount}
                onClick={() => setTeamCount(count)}
              >
                {count}
              </button>
            ))}
          </div>
          <div className={styles.row}>
            <button className="btn secondary" onClick={() => setStep('players')}>
              {t('setup.back')}
            </button>
            <button className="btn large" onClick={goToTeams}>
              {t('setup.next')}
            </button>
          </div>
        </>
      )}

      {step === 'teams' && (
        <>
          <h2 className={styles.headline}>{t('setup.teamsTitle')}</h2>
          <ul className={styles.teams}>
            {groups.map((teamPlayers, i) => (
              <li
                key={TEAM_PRESETS[i].color}
                className={styles.team}
                style={{ '--team-color': TEAM_PRESETS[i].color } as CSSProperties}
              >
                <input
                  className={styles.input}
                  value={nameOverrides[i] ?? teamNames[i]}
                  aria-label={t('setup.teamName', { number: i + 1 })}
                  onChange={(event) => {
                    const next = [...nameOverrides]
                    next[i] = event.target.value
                    setNameOverrides(next)
                  }}
                />
                <p className={styles.members}>{teamPlayers.join(', ')}</p>
              </li>
            ))}
          </ul>
          <div className={styles.row}>
            <button className="btn secondary" onClick={() => setStep('count')}>
              {t('setup.back')}
            </button>
            <button
              className="btn secondary"
              onClick={() => setGroups(distributePlayers(players, teamCount))}
            >
              {t('setup.reshuffle')}
            </button>
            <button className="btn large" onClick={goToStarter}>
              {t('setup.next')}
            </button>
          </div>
        </>
      )}

      {step === 'starter' && (
        <>
          <h2 className={styles.headline}>{t('setup.starterTitle')}</h2>
          <Wheel
            segments={segments}
            disabled={starter !== null}
            onResult={(segment) => setStarter(segments.findIndex((s) => s.id === segment.id))}
          />
          {starter !== null && (
            <p className={styles.result} style={{ color: TEAM_PRESETS[starter].color }}>
              {t('setup.starterResult', { name: teamNames[starter] })}
            </p>
          )}
          <div className={styles.row}>
            <button className="btn secondary" onClick={() => setStep('teams')}>
              {t('setup.back')}
            </button>
            <button className="btn large" disabled={starter === null} onClick={start}>
              {t('setup.start')}
            </button>
          </div>
        </>
      )}
    </main>
  )
}
