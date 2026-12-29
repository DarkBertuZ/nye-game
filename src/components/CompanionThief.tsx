import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { sfx } from '../lib/sfx'
import type { Team } from '../store/gameStore'
import { PawnIcon } from './Pawn'
import styles from './CompanionThief.module.css'

const duration = 7
const peekDuration = 4.2

interface CompanionThiefProps {
  team: Team
  onPickup: () => void
  onComplete: () => void
  onThiefSoundChange: (active: boolean) => void
}

export function CompanionThief({
  team,
  onPickup,
  onComplete,
  onThiefSoundChange,
}: CompanionThiefProps) {
  const sceneRef = useRef<HTMLDivElement>(null)
  const [point, setPoint] = useState<{ x: number; y: number }>()
  const [pickedUp, setPickedUp] = useState(false)
  const [peekComplete, setPeekComplete] = useState(false)
  const [thiefReady, setThiefReady] = useState(false)
  const [thiefHeight, setThiefHeight] = useState(0)
  const thiefRef = useRef<HTMLDivElement>(null)
  const reducedMotion = useReducedMotion()
  const pickup = useEffectEvent(onPickup)

  useEffect(() => {
    sfx.thief()
    onThiefSoundChange(true)
    return () => sfx.stopThief(() => onThiefSoundChange(false))
  }, [onThiefSoundChange])

  useEffect(() => {
    let frame = 0
    frame = window.requestAnimationFrame(() => {
      const pawn = document.querySelector<SVGGraphicsElement>(
        `[data-team-pawn="${CSS.escape(team.id)}"]`,
      )
      const scene = sceneRef.current
      if (!pawn || !scene) return
      const pawnRect = pawn.getBoundingClientRect()
      const sceneRect = scene.getBoundingClientRect()
      setPoint({
        x: pawnRect.left + pawnRect.width / 2 - sceneRect.left,
        y: pawnRect.top + pawnRect.height / 2 - sceneRect.top,
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [team.id])

  useEffect(() => {
    if (!point) return
    const timer = window.setTimeout(() => setThiefReady(true), 1000)
    return () => window.clearTimeout(timer)
  }, [point])

  useEffect(() => {
    if (!point || !thiefReady || !peekComplete) return
    const timer = window.setTimeout(
      () => {
        setPickedUp(true)
        pickup()
      },
      (reducedMotion ? 0 : duration * 0.34) * 1000,
    )
    return () => window.clearTimeout(timer)
  }, [point, thiefReady, peekComplete, reducedMotion])

  if (!point) return <div ref={sceneRef} className={styles.scene} />
  const width = Math.min(window.innerWidth, window.innerHeight) + 100

  return (
    <div ref={sceneRef} className={styles.scene}>
      {thiefReady && !peekComplete && (
        <motion.div
          key="thief-peek"
          ref={thiefRef}
          className={`${styles.thief} ${styles.peekThief}`}
          aria-hidden="true"
          initial={{ x: window.innerWidth / 2, y: window.innerHeight + 1000 }}
          animate={
            thiefHeight
              ? {
                  x: window.innerWidth / 2,
                  y: [
                    window.innerHeight + thiefHeight + 50,
                    window.innerHeight + thiefHeight * 0.48,
                    window.innerHeight + thiefHeight * 0.48,
                    window.innerHeight + thiefHeight + 50,
                  ],
                }
              : { x: window.innerWidth / 2, y: window.innerHeight + 1000 }
          }
          transition={{
            duration: reducedMotion ? 3 : peekDuration,
            times: reducedMotion ? [0, 1 / 6, 5 / 6, 1] : [0, 0.26, 0.74, 1],
            ease: ['easeIn', 'linear', 'easeIn'],
          }}
          onAnimationComplete={() => {
            if (thiefHeight) setPeekComplete(true)
          }}
        >
          <img
            src={`${import.meta.env.BASE_URL}img/thief.png`}
            alt=""
            onLoad={() => {
              if (thiefRef.current) setThiefHeight(thiefRef.current.offsetHeight)
            }}
          />
        </motion.div>
      )}
      {thiefReady && peekComplete && (
        <motion.div
          key="thief-crossing"
          className={styles.thief}
          initial={{ x: -width, y: point.y }}
          animate={{
            x: [-width, point.x, point.x, window.innerWidth + width],
            y: [point.y, point.y, point.y, point.y],
          }}
          transition={{
            duration: reducedMotion ? 0.01 : duration,
            times: [0, 0.34, 0.58, 1],
            ease: ['easeOut', 'linear', 'easeIn'],
          }}
          onAnimationComplete={onComplete}
        >
          <img src={`${import.meta.env.BASE_URL}img/thief.png`} alt="" />
          {pickedUp && (
            <PawnIcon
              className={styles.pawn}
              pawn={team.pawn}
              color={team.color}
              equipped={team.equipped}
            />
          )}
        </motion.div>
      )}
    </div>
  )
}
