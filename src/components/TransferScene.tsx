import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Transfer } from '../lib/teams'
import type { Team } from '../store/gameStore'
import { sfx } from '../lib/sfx'
import { TeamPanel } from './TeamPanel'
import styles from './TransferScene.module.css'

const duration = 6.8
const peekDuration = 4.2

interface TransferSceneProps {
  teams: Team[]
  transfer: Transfer
  deferred?: boolean
  onComplete?: () => void
  onThiefSoundChange: (active: boolean) => void
}

export function TransferScene({
  teams,
  transfer,
  deferred = false,
  onComplete,
  onThiefSoundChange,
}: TransferSceneProps) {
  const sceneRef = useRef<HTMLDivElement>(null)
  const thiefSoundActive = useRef(false)
  const [visible, setVisible] = useState(true)
  const [pickedUp, setPickedUp] = useState(false)
  const [arrived, setArrived] = useState(false)
  const [peekComplete, setPeekComplete] = useState(false)
  const [thiefReady, setThiefReady] = useState(false)
  const [thiefHeight, setThiefHeight] = useState(0)
  const thiefRef = useRef<HTMLDivElement>(null)
  const [points, setPoints] = useState<{
    from: { x: number; y: number }
    to: { x: number; y: number }
  }>()
  const reducedMotion = useReducedMotion()
  const from = teams.find((team) => team.id === transfer.fromTeamId)
  const to = teams.find((team) => team.id === transfer.toTeamId)
  const displayTeams = teams.map((team) => {
    if (deferred) {
      if (team.id === transfer.toTeamId && arrived && !team.players.includes(transfer.player)) {
        return { ...team, players: [...team.players, transfer.player] }
      }
      if (team.id === transfer.fromTeamId && pickedUp) {
        return { ...team, players: team.players.filter((player) => player !== transfer.player) }
      }
      return team
    }
    if (team.id === transfer.toTeamId) {
      return {
        ...team,
        players: arrived
          ? team.players
          : team.players.filter((player) => player !== transfer.player),
      }
    }
    if (team.id === transfer.fromTeamId && !pickedUp && !team.players.includes(transfer.player)) {
      return { ...team, players: [...team.players, transfer.player] }
    }
    return team
  })

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), duration * 1000 + 7500)
    return () => window.clearTimeout(timer)
  }, [])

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
        if (!source || !target) return
        const sceneRect = scene.getBoundingClientRect()
        const center = (element: HTMLElement) => {
          const rect = element.getBoundingClientRect()
          return {
            x: rect.left + rect.width / 2 - sceneRect.left,
            y: rect.top + rect.height / 2 - sceneRect.top,
          }
        }
        setPoints({ from: center(source), to: center(target) })
      })
    }, 750)
    return () => {
      window.clearTimeout(timer)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [transfer.fromTeamId, transfer.player, transfer.toTeamId])

  useEffect(() => {
    if (!points) return
    const entranceTimer = window.setTimeout(() => setThiefReady(true), 1000)
    return () => window.clearTimeout(entranceTimer)
  }, [points])

  useEffect(() => {
    if (!points || !thiefReady || !peekComplete) return
    const pickupTimer = window.setTimeout(
      () => setPickedUp(true),
      (reducedMotion ? 0 : duration * 0.27) * 1000,
    )
    const dropTimer = window.setTimeout(
      () => setArrived(true),
      (reducedMotion ? 0.01 : duration * 0.78) * 1000,
    )
    return () => {
      window.clearTimeout(pickupTimer)
      window.clearTimeout(dropTimer)
    }
  }, [points, thiefReady, peekComplete, reducedMotion])

  if (!visible) return null
  return (
    <div
      ref={sceneRef}
      className={styles.scene}
      aria-label={`${transfer.player} moved from ${from?.name} to ${to?.name}`}
    >
      <div className={styles.backdrop} />
      <TeamPanel
        teams={displayTeams}
        currentTeamId={to?.id}
        transfer={transfer}
        spotlight
        transferTargetTeamId={transfer.toTeamId}
        transferArrived={arrived}
        transferInFlight={pickedUp && !arrived}
        transferSourceTeamId={transfer.fromTeamId}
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
          initial={{ x: -120, y: points.from.y }}
          animate={{
            x: [
              -120,
              points.from.x,
              points.from.x,
              points.to.x,
              points.to.x,
              window.innerWidth + 120,
            ],
            y: [points.from.y, points.from.y, points.from.y, points.to.y, points.to.y, points.to.y],
          }}
          transition={{
            duration: reducedMotion ? 0.01 : duration,
            times: [0, 0.27, 0.34, 0.76, 0.83, 1],
            ease: ['easeOut', 'linear', 'easeInOut', 'linear', 'easeIn'],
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
          <span className={styles.stolenPlayer}>{transfer.player}</span>
        </motion.div>
      )}
    </div>
  )
}
