import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { movePlayer, transferLegs, type Transfer } from '../lib/teams'
import type { Team } from '../store/gameStore'
import { sfx } from '../lib/sfx'
import { TeamPanel } from './TeamPanel'
import styles from './TransferScene.module.css'

// Seconds into the crossing at which the thief reaches each stop: pick up and drop the first
// player, then (for a swap) pick up the second one and bring them back.
const arrivals = [1.8, 5.1, 6.3, 9.6]
const pause = 0.5
const exit = 1.2
const peekDuration = 4.2

interface TransferSceneProps {
  teams: Team[]
  transfer: Transfer
  onComplete?: () => void
  onThiefSoundChange: (active: boolean) => void
}

export function TransferScene({
  teams,
  transfer,
  onComplete,
  onThiefSoundChange,
}: TransferSceneProps) {
  const sceneRef = useRef<HTMLDivElement>(null)
  const thiefSoundActive = useRef(false)
  const [visible, setVisible] = useState(true)
  // Number of stops the thief has reached.
  const [step, setStep] = useState(0)
  const [peekComplete, setPeekComplete] = useState(false)
  const [thiefReady, setThiefReady] = useState(false)
  const [thiefHeight, setThiefHeight] = useState(0)
  const thiefRef = useRef<HTMLDivElement>(null)
  const [points, setPoints] = useState<{ x: number; y: number }[]>()
  const reducedMotion = useReducedMotion()
  const from = teams.find((team) => team.id === transfer.fromTeamId)
  const to = teams.find((team) => team.id === transfer.toTeamId)
  const legs = transferLegs(transfer)
  const stopCount = legs.length * 2
  const duration = arrivals[stopCount - 1] + pause + exit
  const legIndex = Math.min(Math.floor(step / 2), legs.length - 1)
  const leg = legs[legIndex]
  const arrived = step > legIndex * 2 + 1
  const carrying = step % 2 === 1
  const displayTeams = legs.reduce(
    (result, move, index) => movePlayer(result, move, step > index * 2, step > index * 2 + 1),
    teams,
  )

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), duration * 1000 + 7500)
    return () => window.clearTimeout(timer)
  }, [duration])

  useEffect(() => {
    sfx.thief()
    thiefSoundActive.current = true
    onThiefSoundChange(true)
    return () => {
      if (!thiefSoundActive.current) return
      thiefSoundActive.current = false
      sfx.stopThief(() => onThiefSoundChange(false))
    }
  }, [onThiefSoundChange])

  useEffect(() => {
    if (!sceneRef.current) return
    let frame = 0
    const timer = window.setTimeout(() => {
      frame = window.requestAnimationFrame(() => {
        const scene = sceneRef.current
        if (!scene) return
        const source = scene.querySelector<HTMLElement>('[data-transfer-source]')
        const target = scene.querySelector<HTMLElement>('[data-transfer-target]')
        const stops = [source, target]
        if (transfer.returnPlayer !== undefined) {
          // The second player is dropped where the first one was picked up.
          const returnPlayer = scene.querySelector<HTMLElement>(
            `[data-player="${CSS.escape(transfer.returnPlayer)}"]`,
          )
          stops.push(returnPlayer, source)
        }
        if (!stops.every((stop) => stop !== null)) return
        const sceneRect = scene.getBoundingClientRect()
        const center = (element: HTMLElement) => {
          const rect = element.getBoundingClientRect()
          return {
            x: rect.left + rect.width / 2 - sceneRect.left,
            y: rect.top + rect.height / 2 - sceneRect.top,
          }
        }
        setPoints(stops.map(center))
      })
    }, 750)
    return () => {
      window.clearTimeout(timer)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [transfer.fromTeamId, transfer.player, transfer.toTeamId, transfer.returnPlayer])

  useEffect(() => {
    if (!points) return
    const entranceTimer = window.setTimeout(() => setThiefReady(true), 1000)
    return () => window.clearTimeout(entranceTimer)
  }, [points])

  useEffect(() => {
    if (!points || !thiefReady || !peekComplete) return
    const timers = arrivals
      .slice(0, stopCount)
      .map((at, index) =>
        window.setTimeout(() => setStep(index + 1), reducedMotion ? 0 : at * 1000),
      )
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [points, thiefReady, peekComplete, reducedMotion, stopCount])

  if (!visible) return null
  return (
    <div
      ref={sceneRef}
      className={styles.scene}
      aria-label={
        transfer.returnPlayer === undefined
          ? `${transfer.player} moved from ${from?.name} to ${to?.name}`
          : `${transfer.player} and ${transfer.returnPlayer} swapped between ${from?.name} and ${to?.name}`
      }
    >
      <div className={styles.backdrop} />
      <TeamPanel
        teams={displayTeams}
        currentTeamId={leg.toTeamId}
        transfer={leg}
        spotlight
        transferTargetTeamId={leg.toTeamId}
        transferArrived={arrived}
        transferInFlight={carrying}
        transferSourceTeamId={leg.fromTeamId}
      />
      {points && thiefReady && !peekComplete && (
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
      {points && thiefReady && peekComplete && (
        <motion.div
          key="thief-crossing"
          className={styles.thief}
          aria-hidden="true"
          initial={{ x: -120, y: points[0].y }}
          animate={{
            x: [-120, ...points.flatMap(({ x }) => [x, x]), window.innerWidth + 120],
            y: [points[0].y, ...points.flatMap(({ y }) => [y, y]), points[points.length - 1].y],
          }}
          transition={{
            duration: reducedMotion ? 0.01 : duration,
            times: [
              0,
              ...arrivals.slice(0, stopCount).flatMap((at) => [at, at + pause]),
              duration,
            ].map((at) => at / duration),
            ease: [
              ...points.flatMap(
                (_, index) => [index === 0 ? 'easeOut' : 'easeInOut', 'linear'] as const,
              ),
              'easeIn',
            ],
          }}
          onAnimationComplete={() => {
            if (thiefSoundActive.current) {
              thiefSoundActive.current = false
              sfx.stopThief(() => onThiefSoundChange(false))
            }
            onComplete?.()
          }}
        >
          <img src={`${import.meta.env.BASE_URL}img/thief.png`} alt="" />
          {carrying && <span className={styles.stolenPlayer}>{leg.player}</span>}
        </motion.div>
      )}
    </div>
  )
}
