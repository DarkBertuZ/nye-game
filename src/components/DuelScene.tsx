import { QRCodeSVG } from 'qrcode.react'
import { useEffect, type CSSProperties } from 'react'
import { useT } from '../i18n/useT'
import { confettiBurst } from '../lib/confetti'
import { sfx } from '../lib/sfx'
import type { DuelState, Team } from '../store/gameStore'
import styles from './DuelScene.module.css'
import { PawnIcon } from './Pawn'
import { useMegaWheelSegments } from './useMegaWheelSegments'
import { Wheel } from './Wheel'

interface DuelSceneProps {
  duel: DuelState
  teams: Team[]
  companionUrl: string
  onAdvance: () => void
  onSpin: (segmentId: string) => void
  onContinue: () => void
}

const timedStages: Partial<Record<DuelState['stage'], number>> = {
  announcement: 2200,
  answers: 3500,
  reveal: 3500,
  winner: 3500,
}

export function DuelScene({
  duel,
  teams,
  companionUrl,
  onAdvance,
  onSpin,
  onContinue,
}: DuelSceneProps) {
  const t = useT()
  const megaWheelSegments = useMegaWheelSegments(
    duel.wheelUpgraded,
    duel.jackpotWon,
    duel.wheelIndex,
  )
  const teamById = new Map(teams.map((team) => [team.id, team]))
  const timers = timedStages[duel.stage]

  useEffect(() => {
    if (duel.stage === 'announcement') sfx.boom()
    if (duel.stage === 'join') {
      const impact = window.setTimeout(() => sfx.explosion(), 650)
      return () => window.clearTimeout(impact)
    }
    if (duel.stage === 'winner') {
      confettiBurst({ y: 0.55 }, 180)
      sfx.winFanfare()
    }
    if (duel.stage === 'wheelIntro') {
      let trackFinished = false
      let entranceFinished = false
      let advanced = false
      const advanceWhenReady = () => {
        if (trackFinished && entranceFinished && !advanced) {
          advanced = true
          onAdvance()
        }
      }
      const stopRockTrack = sfx.rockIntro(() => {
        trackFinished = true
        advanceWhenReady()
      })
      const entranceTimer = window.setTimeout(() => {
        entranceFinished = true
        advanceWhenReady()
      }, 4300)
      return () => {
        window.clearTimeout(entranceTimer)
        stopRockTrack()
      }
    }
    if (timers === undefined) return
    const timer = window.setTimeout(onAdvance, timers)
    return () => window.clearTimeout(timer)
  }, [duel.stage, onAdvance, timers])

  const opponents = [duel.landingTeamId, ...duel.opponentTeamIds]
    .map((id) => teamById.get(id))
    .filter((team): team is Team => Boolean(team))
  const wheelWinner = teamById.get(duel.winnerTeamIds[duel.wheelIndex])
  const wheelResult = megaWheelSegments.find((segment) => segment.id === duel.wheelResult)

  return (
    <div
      className={`${styles.overlay} ${
        duel.stage === 'wheelIntro' || duel.stage === 'wheelSpin' ? styles.wheelOverlay : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-live="polite"
    >
      <section className={styles.panel}>
        {duel.stage === 'announcement' && (
          <>
            <h1 className={styles.title}>{t('duel.announcement')}</h1>
            <PawnFaceoff teams={opponents} />
          </>
        )}

        {duel.stage === 'join' && (
          <>
            <h1 className={styles.heading}>{t('duel.joinTitle')}</h1>
            <PawnFaceoff teams={opponents} />
            <div className={styles.join}>
              <div>
                <h2>{t('duel.joinHelp')}</h2>
                <p>
                  {t('duel.loggedIn', {
                    joined: duel.joinedTeamIds.length,
                    total: duel.teamIds.length,
                  })}
                </p>
              </div>
              <QRCodeSVG value={companionUrl} size={180} level="M" />
            </div>
          </>
        )}

        {duel.stage === 'question' && (
          <>
            <p className={styles.eyebrow}>{t('duel.questionLabel')}</p>
            <h1 className={styles.question}>{duel.question.prompt}</h1>
            <p className={styles.progress}>
              {t('duel.answersLocked', {
                answered: Object.keys(duel.answers).length,
                total: duel.teamIds.length,
              })}
            </p>
          </>
        )}

        {duel.stage === 'answers' && (
          <>
            <p className={styles.eyebrow}>ALLE ANTWOORDEN BINNEN</p>
            <h1 className={styles.heading}>{t('duel.answersTitle')}</h1>
            <GuessList duel={duel} teams={teamById} />
          </>
        )}

        {duel.stage === 'reveal' && (
          <>
            <p className={styles.eyebrow}>{t('duel.answerLabel')}</p>
            <h1 className={styles.answer}>
              {duel.question.answer.toLocaleString('nl-NL')} {duel.question.unit}
            </h1>
            <GuessList duel={duel} teams={teamById} />
          </>
        )}

        {duel.stage === 'winner' && (
          <>
            <p className={styles.eyebrow}>{t('duel.closest')}</p>
            <h1 className={styles.heading}>
              {t(duel.winnerTeamIds.length > 1 ? 'duel.tiedWins' : 'duel.wins', {
                teams: duel.winnerTeamIds
                  .map((id) => teamById.get(id)?.name)
                  .filter(Boolean)
                  .join(' & '),
              })}
            </h1>
            <p className={styles.progress}>{t('duel.confetti')}</p>
          </>
        )}

        {(duel.stage === 'wheelIntro' || duel.stage === 'wheelSpin') && (
          <>
            <h1 className={styles.wheelTitle}>{t('duel.wheelTitle')}</h1>
            <p className={styles.progress}>
              {duel.stage === 'wheelIntro'
                ? t('duel.rockstars')
                : t(duel.wheelUpgraded ? 'duel.spinUpgraded' : 'duel.spinFor', {
                    name: wheelWinner?.name ?? '',
                  })}
            </p>
            <div
              className={`${styles.wheelStage} ${duel.stage === 'wheelIntro' ? styles.wheelEntering : ''}`}
            >
              <div className={styles.spotlights} aria-hidden="true" />
              {duel.stage === 'wheelIntro' && (
                <div className={styles.rockstars} aria-hidden="true">
                  <div className={styles.rockstar}>
                    <img src={`${import.meta.env.BASE_URL}img/rockstar.png`} alt="" />
                  </div>
                  <div className={`${styles.rockstar} ${styles.rockstarRight}`}>
                    <img src={`${import.meta.env.BASE_URL}img/rockstar.png`} alt="" />
                  </div>
                </div>
              )}
              <div className={styles.wheel}>
                <Wheel
                  key={`${duel.wheelIndex}-${duel.winnerTeamIds[duel.wheelIndex]}-${Boolean(duel.wheelUpgraded)}`}
                  large
                  disabled={duel.stage === 'wheelIntro'}
                  segments={megaWheelSegments}
                  onResult={(segment) => onSpin(segment.id)}
                />
              </div>
            </div>
          </>
        )}

        {duel.stage === 'wheelResult' && (
          <>
            <p className={styles.eyebrow}>{t('duel.wheelTitle')}</p>
            <h1 className={styles.heading}>{t('duel.gets', { name: wheelWinner?.name ?? '' })}</h1>
            {wheelResult?.image && (
              <img className={styles.resultImage} src={wheelResult.image} alt="" />
            )}
            <p className={styles.answer}>{wheelResult?.label ?? 'Niks'}</p>
            {wheelResult?.type === 'wheel-upgrade' && (
              <p className={styles.progress}>{t('duel.upgradeWon')}</p>
            )}
            {wheelResult?.type === 'verdubbelinda' && (
              <p className={styles.progress}>{t('duel.verdubbelindaWon')}</p>
            )}
            {wheelResult?.type === 'beena' && (
              <p className={styles.progress}>{t('duel.beenaWon')}</p>
            )}
            <button type="button" className={styles.continue} onClick={onContinue}>
              {t(wheelResult?.type === 'wheel-upgrade' ? 'duel.spinAgain' : 'duel.continue')}
            </button>
          </>
        )}
      </section>
    </div>
  )
}

function PawnFaceoff({ teams }: { teams: Team[] }) {
  return (
    <div className={styles.faceoff}>
      {teams.map((team, index) => (
        <div
          key={team.id}
          className={`${styles.fighter} ${index % 2 === 1 ? styles.fighterRight : ''}`}
          style={{ '--team-color': team.color } as CSSProperties}
        >
          <PawnIcon pawn={team.pawn} color={team.color} equipped={team.equipped} />
          <strong>{team.name}</strong>
        </div>
      ))}
    </div>
  )
}

function GuessList({ duel, teams }: { duel: DuelState; teams: Map<string, Team> }) {
  return (
    <ul className={styles.guesses}>
      {duel.teamIds.map((id) => {
        const team = teams.get(id)
        if (!team) return null
        return (
          <li key={id} style={{ borderColor: team.color }}>
            <span>{team.name}</span>
            <strong>
              {duel.answers[id]?.toLocaleString('nl-NL')} {duel.question.unit}
            </strong>
          </li>
        )
      })}
    </ul>
  )
}
