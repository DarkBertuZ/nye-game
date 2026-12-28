import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import { confettiBurst } from '../lib/confetti'
import { sfx } from '../lib/sfx'
import { rollDie } from '../lib/turn'
import { useGameStore } from '../store/gameStore'
import { Die } from './Die'
import styles from './ThirtySecondsScene.module.css'

// The die of a normal turn, rolled once.
function ScoreDie({ value, onRolled }: { value?: number; onRolled: (die: number) => void }) {
  const color = useGameStore((state) => state.teams[state.currentTeamIndex].color)
  const [rolled, setRolled] = useState(value)
  return (
    <Die
      value={rolled}
      color={color}
      rolling={rolled !== undefined && value === undefined}
      onRollEnd={() => rolled !== undefined && onRolled(rolled)}
      onClick={rolled === undefined ? () => setRolled(rollDie(gameConfig.die)) : undefined}
    />
  )
}

export function ThirtySecondsScene() {
  const t = useT()
  const turn = useGameStore((state) => state.turn)
  const timeout = useGameStore((state) => state.timeout30Seconds)
  const stop = useGameStore((state) => state.stop30Seconds)
  const score = useGameStore((state) => state.score30Seconds)
  const setDie = useGameStore((state) => state.set30SecondsDie)
  const finish = useGameStore((state) => state.finish30Seconds)
  const [now, setNow] = useState(() => Date.now())
  const [showResultDie, setShowResultDie] = useState(false)
  const playedCollisionSound = useRef(false)
  const playedPopSound = useRef(false)
  const buzzedDeadline = useRef<number | null>(null)
  const popTimer = useRef<number | undefined>(undefined)
  const playResultPop = () => {
    if (playedPopSound.current) return
    sfx.pop()
    playedPopSound.current = true
  }
  useEffect(() => {
    if (turn.step !== '30seconds' || turn.thirtyStage !== 'active') return
    const timer = window.setInterval(() => {
      setNow(Date.now())
      const deadline = turn.thirtyDeadline ?? Infinity
      if (Date.now() >= deadline) {
        if (buzzedDeadline.current !== deadline) {
          buzzedDeadline.current = deadline
          sfx.buzzer()
        }
        timeout()
      }
    }, 100)
    return () => window.clearInterval(timer)
  }, [turn, timeout])
  useEffect(() => {
    if (turn.step === '30seconds' && turn.thirtyStage === 'result') {
      if (!playedCollisionSound.current) {
        sfx.swoosh()
        playedCollisionSound.current = true
      }
      popTimer.current = window.setTimeout(() => {
        popTimer.current = undefined
        playResultPop()
      }, 1600)
    } else {
      if (popTimer.current !== undefined) window.clearTimeout(popTimer.current)
      popTimer.current = undefined
      setShowResultDie(false)
      playedCollisionSound.current = false
      playedPopSound.current = false
    }
    return () => {
      if (popTimer.current !== undefined) window.clearTimeout(popTimer.current)
      popTimer.current = undefined
    }
  }, [turn.step, turn.thirtyStage])
  if (turn.step !== '30seconds' || !turn.thirtyStage) return null
  const seconds = Math.max(0, Math.ceil(((turn.thirtyDeadline ?? now) - now) / 1000))
  const resultValue =
    (turn.thirtyResult ?? 0) > 0 ? `+${turn.thirtyResult}` : (turn.thirtyResult ?? 0)
  const stopTimer = () => {
    stop()
  }
  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-live="polite">
      <section className={styles.panel}>
        {turn.thirtyStage === 'ready' && (
          <>
            <h1>30 seconds</h1>
            <p>Open de companion app en start de ronde.</p>
          </>
        )}
        {turn.thirtyStage === 'active' && (
          <>
            <p>{t('30s.timer')}</p>
            <motion.div
              key={seconds}
              className={styles.clock}
              initial={{ scale: 1.15 }}
              animate={{ scale: 1 }}
            >
              {seconds}
            </motion.div>
            <button className="btn large" onClick={stopTimer}>
              {t('30s.stop')}
            </button>
          </>
        )}
        {turn.thirtyStage === 'scoring' && (
          <>
            <h1>{t('30s.score')}</h1>
            <div className={styles.choices}>
              <section className={styles.choicePanel}>
                <h2>{t('30s.correct')}</h2>
                <div
                  className={`${styles.scores} ${styles.correctGrid}`}
                  role="group"
                  aria-label={t('30s.correct')}
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                    <button
                      className={`btn large ${turn.thirtyCorrect === n ? styles.selected : ''} ${n === 0 ? styles.zeroButton : ''}`}
                      style={
                        n === 0
                          ? undefined
                          : { gridRow: Math.ceil(n / 2), gridColumn: n % 2 === 1 ? 2 : 3 }
                      }
                      aria-pressed={turn.thirtyCorrect === n}
                      key={n}
                      onClick={() => score(n)}
                    >
                      <span className={styles.buttonNumber}>{n}</span>
                    </button>
                  ))}
                </div>
              </section>
              <section className={styles.choicePanel}>
                <h2>{t('30s.die')}</h2>
                <div className={styles.dieSpot}>
                  <ScoreDie value={turn.thirtyDie} onRolled={setDie} />
                </div>
              </section>
            </div>
          </>
        )}
        {turn.thirtyStage === 'result' && (
          <>
            <div
              className={styles.crash}
              role="status"
              aria-label={t('30s.result', {
                correct: turn.thirtyCorrect ?? 0,
                die: turn.thirtyDie ?? 0,
                result: resultValue,
              })}
            >
              {!showResultDie ? (
                <>
                  <motion.div
                    className={`${styles.value} ${styles.correctValue}`}
                    initial={{ x: -260, rotate: -25, scale: 1.7 }}
                    animate={{ x: 0, rotate: 0, scale: 1 }}
                    transition={{ delay: 0.25, duration: 1.6, type: 'spring', bounce: 0.45 }}
                  >
                    {turn.thirtyCorrect}
                  </motion.div>
                  <motion.div
                    className={`${styles.value} ${styles.dieValue}`}
                    initial={{ x: 260, rotate: 25, scale: 1.7 }}
                    animate={{ x: 0, rotate: 0, scale: 1 }}
                    transition={{ delay: 0.25, duration: 1.6, type: 'spring', bounce: 0.45 }}
                    onAnimationComplete={() => {
                      playResultPop()
                      setShowResultDie(true)
                      confettiBurst({ x: 0.5, y: 0.48 }, 220)
                    }}
                  >
                    {turn.thirtyDie}
                  </motion.div>
                </>
              ) : (
                <motion.div
                  className={`${styles.value} ${styles.resultDie}`}
                  initial={{ scale: 0.5, rotate: -20 }}
                  animate={{ scale: 1.25, rotate: 0 }}
                  transition={{ type: 'spring', bounce: 0.6 }}
                >
                  {resultValue}
                </motion.div>
              )}
            </div>
            <button className="btn large" onClick={finish}>
              Verder
            </button>
          </>
        )}
      </section>
    </div>
  )
}
