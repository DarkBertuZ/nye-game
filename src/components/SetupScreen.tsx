import { motion } from 'motion/react'
import { useMemo, useState, type CSSProperties } from 'react'
import type { PawnId } from '../config/types'
import { PAWN_IDS } from '../data/pawns'
import { useT } from '../i18n/useT'
import {
  MAX_TEAM_NAME_LENGTH,
  MIN_PLAYERS,
  MIN_TEAMS,
  TEAM_PRESETS,
  dealOrder,
  defaultTeamCount,
  distributePlayers,
  maxTeamCount,
  rotateToStarter,
  type DealtPlayer,
} from '../lib/setup'
import type { GameSetup } from '../store/gameStore'
import { PawnIcon } from './Pawn'
import styles from './SetupScreen.module.css'
import { useTeamDraw } from './useTeamDraw'
import { Wheel } from './Wheel'

type Step = 'players' | 'count' | 'teams' | 'pawns' | 'starter'

interface SetupScreenProps {
  onStart: (setup: GameSetup) => void
}

// players -> team count -> team draw / names -> pawns -> who starts -> start.
// The draft lives in component state; a refresh during setup starts over.
export function SetupScreen({ onStart }: SetupScreenProps) {
  const t = useT()
  const [step, setStep] = useState<Step>('players')
  const [players, setPlayers] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [teamCount, setTeamCount] = useState(MIN_TEAMS)
  const [groups, setGroups] = useState<string[][]>([])
  const [order, setOrder] = useState<DealtPlayer[]>([])
  // Names typed by the user; an empty entry falls back to the (translated) colour name.
  const [nameOverrides, setNameOverrides] = useState<string[]>([])
  // Chosen pawn per team; teams pick in team order.
  const [pawns, setPawns] = useState<PawnId[]>([])
  const [starter, setStarter] = useState<number | null>(null)
  const draw = useTeamDraw(order, groups.length)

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

  const shuffleTeams = () => {
    const next = distributePlayers(players, teamCount)
    setGroups(next)
    setOrder(dealOrder(next))
    setPawns([])
  }

  const goToTeams = () => {
    shuffleTeams()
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
      pawn: pawns[i],
      players: teamPlayers,
    }))
    onStart({ teams: rotateToStarter(teams, starter) })
  }

  const dealtPlayers = order.slice(0, draw.dealt)
  const current = draw.drawing ? order[draw.dealt] : undefined
  const picking = pawns.length < groups.length ? pawns.length : null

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
          <div className={styles.deck}>
            {order.slice(draw.dealt + 1).map(({ player }) => (
              <motion.span key={player} layoutId={`card-${player}`} className={styles.card}>
                {player}
              </motion.span>
            ))}
          </div>
          <div className={styles.stage}>
            {current && (
              <motion.button
                key={current.player}
                layoutId={`card-${current.player}`}
                className={`${styles.card} ${styles.current} ${draw.spinning ? '' : 'beckon'}`}
                disabled={draw.spinning}
                aria-label={t('setup.drawPlayer', { name: current.player })}
                onClick={draw.next}
              >
                {current.player}
              </motion.button>
            )}
          </div>
          <ul className={styles.teams}>
            {groups.map((_, i) => (
              <li
                key={TEAM_PRESETS[i].color}
                className={
                  draw.highlight === i ? `${styles.team} ${styles.spotlight}` : styles.team
                }
                style={{ '--team-color': TEAM_PRESETS[i].color } as CSSProperties}
              >
                <input
                  className={styles.input}
                  value={nameOverrides[i] ?? teamNames[i]}
                  maxLength={MAX_TEAM_NAME_LENGTH}
                  aria-label={t('setup.teamName', { number: i + 1 })}
                  disabled={draw.drawing}
                  onChange={(event) => {
                    const next = [...nameOverrides]
                    next[i] = event.target.value
                    setNameOverrides(next)
                  }}
                />
                <ul className={styles.members}>
                  {dealtPlayers
                    .filter(({ team }) => team === i)
                    .map(({ player }) => (
                      <motion.li key={player} layoutId={`card-${player}`} className={styles.card}>
                        {player}
                      </motion.li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
          <div className={styles.row}>
            <button
              className="btn secondary"
              disabled={draw.spinning}
              onClick={() => setStep('count')}
            >
              {t('setup.back')}
            </button>
            {draw.drawing ? (
              <button className="btn secondary" onClick={draw.skip}>
                {t('setup.skip')}
              </button>
            ) : (
              <button className="btn secondary" onClick={shuffleTeams}>
                {t('setup.reshuffle')}
              </button>
            )}
            <button className="btn large" disabled={draw.drawing} onClick={() => setStep('pawns')}>
              {t('setup.next')}
            </button>
          </div>
        </>
      )}

      {step === 'pawns' && (
        <>
          <h2 className={styles.headline}>{t('setup.pawnsTitle')}</h2>
          {picking === null ? (
            <p className={styles.result}>{t('setup.pawnsDone')}</p>
          ) : (
            <p className={styles.result} style={{ color: TEAM_PRESETS[picking].color }}>
              {t('setup.pawnPick', { name: teamNames[picking] })}
            </p>
          )}
          <ul className={styles.pawns}>
            {PAWN_IDS.map((pawn) => {
              const owner = pawns.indexOf(pawn)
              const color = TEAM_PRESETS[owner === -1 ? (picking ?? 0) : owner].color
              return (
                <li key={pawn}>
                  <button
                    className={owner === -1 ? styles.pawn : `${styles.pawn} ${styles.taken}`}
                    style={{ '--team-color': color } as CSSProperties}
                    aria-label={t(`pawn.${pawn}`)}
                    disabled={owner !== -1 || picking === null}
                    onClick={() => setPawns([...pawns, pawn])}
                  >
                    <motion.span
                      className={styles.pawnArt}
                      animate={owner === -1 ? { scale: 1 } : { scale: [1, 1.25, 1] }}
                    >
                      <PawnIcon pawn={pawn} color={color} className={styles.pawnIcon} />
                    </motion.span>
                    <span>{t(`pawn.${pawn}`)}</span>
                    <span className={styles.owner}>{owner === -1 ? '' : teamNames[owner]}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <div className={styles.row}>
            <button className="btn secondary" onClick={() => setStep('teams')}>
              {t('setup.back')}
            </button>
            <button
              className="btn secondary"
              disabled={pawns.length === 0}
              onClick={() => setPawns(pawns.slice(0, -1))}
            >
              {t('setup.undo')}
            </button>
            <button className="btn large" disabled={picking !== null} onClick={goToStarter}>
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
            <button className="btn secondary" onClick={() => setStep('pawns')}>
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
