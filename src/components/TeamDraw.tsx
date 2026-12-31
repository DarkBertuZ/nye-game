import { motion } from 'motion/react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { useT } from '../i18n/useT'
import { confettiBurst } from '../lib/confetti'
import { MAX_TEAM_NAME_LENGTH, TEAM_PRESETS, type DealtPlayer } from '../lib/setup'
import styles from './TeamDraw.module.css'
import { DRAW_FLY_MS, type useTeamDraw } from './useTeamDraw'

const FLIGHT = { layout: { duration: DRAW_FLY_MS / 1000, ease: 'easeIn' } } as const

interface TeamDrawProps {
  order: DealtPlayer[]
  teamCount: number
  draw: ReturnType<typeof useTeamDraw>
  names: string[]
  onRename: (team: number, name: string) => void
}

// The teams stay anonymous until everyone is drawn; only then can they be named.
export function TeamDraw({ order, teamCount, draw, names, onRename }: TeamDrawProps) {
  const t = useT()
  const teamList = useRef<HTMLUListElement>(null)
  const { dealt, highlight, impact, drawing, spinning, landing } = draw
  const presets = TEAM_PRESETS.slice(0, teamCount)
  const upcoming = order.slice(dealt)
  const current = landing ? undefined : upcoming.shift()
  const lit = impact ?? highlight

  let mood = 'idle'
  if (!drawing) mood = 'complete'
  else if (impact !== null) mood = 'impact'
  else if (spinning) mood = 'tense'

  useEffect(() => {
    const card = impact === null ? undefined : teamList.current?.children[impact]
    if (impact === null || !card) return
    const { left, top, width, height } = card.getBoundingClientRect()
    confettiBurst(
      { x: (left + width / 2) / window.innerWidth, y: (top + height / 2) / window.innerHeight },
      90,
      [TEAM_PRESETS[impact].color, '#ffffff', '#ffd166'],
    )
  }, [impact])

  return (
    <div
      className={styles.show}
      data-mood={mood}
      style={
        {
          '--lit': lit === null ? 'var(--accent)' : TEAM_PRESETS[lit].color,
          '--teams': teamCount,
        } as CSSProperties
      }
    >
      <div className={styles.backdrop} aria-hidden="true">
        <div className={styles.rays} />
        {presets.map(({ color }, i) => (
          <div
            key={color}
            className={styles.beam}
            style={
              {
                '--team-color': color,
                left: `${((i + 0.5) / teamCount) * 100}%`,
                animationDelay: `${i * -1.7}s`,
              } as CSSProperties
            }
          />
        ))}
        <div className={styles.flash} />
      </div>

      <div className={styles.content}>
        <h2 className={`${styles.headline} ${styles.gold}`}>{t('setup.teamsTitle')}</h2>
        <div className={styles.deck} aria-hidden="true">
          {upcoming.map(({ player }) => (
            <motion.span key={player} layoutId={`card-${player}`} className={styles.back} />
          ))}
        </div>
        <div className={styles.stage}>
          {current && (
            <div className={styles.tremble}>
              <motion.button
                key={current.player}
                layoutId={`card-${current.player}`}
                className={`${styles.current} ${spinning ? '' : 'beckon'}`}
                disabled={spinning}
                aria-label={t('setup.drawPlayer', { name: current.player })}
                onClick={draw.next}
              >
                {current.player}
              </motion.button>
            </div>
          )}
          {!drawing && (
            <motion.p
              className={`${styles.banner} ${styles.gold}`}
              role="status"
              initial={{ scale: 3, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
            >
              {t('setup.teamsDone')}
            </motion.p>
          )}
        </div>
        <ul
          ref={teamList}
          className={
            order.length > teamCount * 4 ? `${styles.teams} ${styles.crowded}` : styles.teams
          }
        >
          {presets.map(({ color }, i) => (
            <li
              key={color}
              className={lit === i ? `${styles.team} ${styles.lit}` : styles.team}
              style={{ '--team-color': color } as CSSProperties}
              aria-label={t('setup.anonymousTeam', { number: i + 1 })}
            >
              <div className={styles.nameplate}>
                {drawing ? (
                  <span className={styles.mystery} aria-hidden="true">
                    ?
                  </span>
                ) : (
                  <motion.input
                    className={styles.name}
                    value={names[i] ?? ''}
                    maxLength={MAX_TEAM_NAME_LENGTH}
                    placeholder={t('setup.teamNamePlaceholder')}
                    aria-label={t('setup.teamName', { number: i + 1 })}
                    initial={{ rotateX: 90, opacity: 0 }}
                    animate={{ rotateX: 0, opacity: 1 }}
                    transition={{ type: 'spring', bounce: 0.5, delay: 0.4 + i * 0.2 }}
                    onChange={(event) => onRename(i, event.target.value)}
                  />
                )}
              </div>
              <ul className={styles.members}>
                {order
                  .slice(0, dealt)
                  .filter(({ team }) => team === i)
                  .map(({ player }) => (
                    <motion.li
                      key={player}
                      layoutId={`card-${player}`}
                      className={styles.card}
                      transition={FLIGHT}
                    >
                      {player}
                    </motion.li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
