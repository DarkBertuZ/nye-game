import confetti from 'canvas-confetti'
import { Howl } from 'howler'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { useT } from '../i18n/useT'
import type { Team } from '../store/gameStore'
import styles from './Celebration.module.css'
import { PawnIcon } from './Pawn'
import { TeamPanel } from './TeamPanel'

const REVEAL_MS = 1200
const FINAL_CHORD_MS = 6000

interface CelebrationProps {
  teams: Team[]
  finish: number
  onPlayAgain: () => void
}

export function Celebration({ teams, finish, onPlayAgain }: CelebrationProps) {
  const t = useT()
  const winner = teams.find((team) => team.position === finish)
  const color = winner?.color ?? '#ffd166'
  const canvas = useRef<HTMLCanvasElement>(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const fanfare = new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/victory.mp3`] })
    const timer = window.setTimeout(() => fanfare.play(), 0)
    return () => {
      clearTimeout(timer)
      fanfare.unload()
    }
  }, [])

  useEffect(() => {
    if (reducedMotion || !canvas.current) return
    const shoot = confetti.create(canvas.current, { resize: true, disableForReducedMotion: true })
    const cues = [REVEAL_MS, 2800, 4400, 4800, 5200, 5600, FINAL_CHORD_MS]
    const timers = cues.map((at) =>
      window.setTimeout(() => {
        const accent = at === REVEAL_MS || at === FINAL_CHORD_MS
        const scale = Math.min(window.innerHeight / 720, window.innerWidth / 1280)
        for (const side of [0, 1]) {
          void shoot({
            origin: { x: side, y: 0.8 },
            angle: side ? 117 : 63,
            spread: accent ? 75 : 42,
            particleCount: accent ? 120 : 32,
            startVelocity: (accent ? 78 : 60) * scale,
            scalar: Math.max(0.7, scale),
            gravity: scale,
            colors: [color, '#ffcf48', '#fff6bf', '#ff6960', '#72ffdc'],
          })
        }
      }, at),
    )
    return () => {
      timers.forEach(clearTimeout)
      shoot.reset()
    }
  }, [color, reducedMotion])

  return (
    <main
      className={styles.scene}
      style={
        {
          '--winner': color,
          '--reveal': `${REVEAL_MS}ms`,
          '--finale': `${FINAL_CHORD_MS}ms`,
        } as CSSProperties
      }
    >
      <div className={styles.sky} aria-hidden="true">
        <div className={styles.rays} />
        <div className={styles.fireworks} />
        <div className={styles.fireworks} />
        <div className={styles.fireworks} />
        <canvas ref={canvas} />
      </div>
      <div className={styles.prize} aria-hidden="true">
        {winner && (
          <PawnIcon
            className={styles.pawn}
            pawn={winner.pawn}
            color={color}
            equipped={winner.equipped}
          />
        )}
        <img className={styles.cup} src={`${import.meta.env.BASE_URL}img/victory-cup.svg`} alt="" />
      </div>
      <h2
        className={styles.headline}
        data-long={(winner && winner.name.length > 10) || undefined}
        aria-live="polite"
      >
        {t('app.wins', { name: winner?.name ?? '' })}
      </h2>
      <TeamPanel teams={teams} winnerId={winner?.id} />
      <button type="button" className={`btn ${styles.again}`} onClick={onPlayAgain}>
        {t('app.playAgain')}
      </button>
    </main>
  )
}
