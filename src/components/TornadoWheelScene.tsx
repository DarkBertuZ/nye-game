import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Team } from '../store/gameStore'
import { PawnIcon } from './Pawn'
import styles from './TornadoWheelScene.module.css'

interface Point {
  x: number
  y: number
}

interface Size {
  width: number
  height: number
}

interface Flight {
  team: Team
  index: number
  from: Point
  size: Size
  target: Point
  tile: number
  orbit: Point[]
}

interface TornadoWheelSceneProps {
  teams: Team[]
  onComplete: (positions: number[]) => void
}

const pawnWidth = 58
const pawnHeight = 88
const orbitRadius = 150
const center = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 })

function shuffledPositions(teams: Team[]) {
  const positions = teams.map(({ position }) => position)
  for (let index = positions.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1))
    ;[positions[index], positions[other]] = [positions[other], positions[index]]
  }
  return positions
}

export function TornadoWheelScene({ teams, onComplete }: TornadoWheelSceneProps) {
  const [flights, setFlights] = useState<Flight[]>([])
  const [phase, setPhase] = useState<'gather' | 'orbit' | 'fling'>('gather')
  const [tornadoEntered, setTornadoEntered] = useState(false)
  const [tornadoSettled, setTornadoSettled] = useState(false)
  const [pickedUp, setPickedUp] = useState<Set<string>>(() => new Set())
  const gathered = useRef(new Set<string>())
  const flung = useRef(new Set<string>())
  const timer = useRef<number | undefined>(undefined)
  const initialTeams = useRef(teams)
  const tornado = center()
  const destinations = useRef(shuffledPositions(teams))

  useEffect(() => {
    const entranceTimer = window.setTimeout(() => setTornadoEntered(true), 4000)
    return () => window.clearTimeout(entranceTimer)
  }, [])

  useEffect(() => {
    let frame = 0
    frame = window.requestAnimationFrame(() => {
      const point = (rect: DOMRect): Point => ({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      })
      const pawnElements = Array.from(document.querySelectorAll<SVGGElement>('[data-team-pawn]'))
      const startTeams = initialTeams.current
      const next = startTeams.map((team, index) => {
        const pawn = pawnElements.find((element) => element.dataset.teamPawn === team.id)
        const pawnArt = pawn?.querySelector<SVGGElement>(':scope > g')
        const tile = destinations.current[index]
        const tileElement = document.querySelector<SVGGElement>(`[data-tile="${tile}"]`)
        const pawnRect = pawnArt?.getBoundingClientRect()
        const matrix = pawnArt?.getScreenCTM()
        const scaleX = matrix ? Math.hypot(matrix.a, matrix.b) : undefined
        const scaleY = matrix ? Math.hypot(matrix.c, matrix.d) : undefined
        const size =
          scaleX && scaleY
            ? { width: 52 * scaleX, height: 92 * scaleY }
            : { width: pawnWidth, height: pawnHeight }
        const from =
          matrix && scaleX && scaleY
            ? { x: matrix.e - 26 * scaleX, y: matrix.f - 88 * scaleY }
            : pawnRect
              ? {
                  x: pawnRect.left + (pawnRect.width - size.width) / 2,
                  y: pawnRect.top + (pawnRect.height - size.height) / 2,
                }
              : { x: center().x - size.width / 2, y: center().y - size.height / 2 }
        const target = tileElement ? point(tileElement.getBoundingClientRect()) : center()
        const angle = (index / Math.max(startTeams.length, 1)) * Math.PI * 2
        const orbit = Array.from({ length: 5 }, (_, step) => {
          const a = angle + (step / 4) * Math.PI * 2
          return {
            x: tornado.x + Math.cos(a) * orbitRadius - size.width / 2,
            y: tornado.y + Math.sin(a) * orbitRadius - size.height / 2,
          }
        })
        return { team, index, from, size, target, tile, orbit }
      })
      setFlights(next)
      if (next.length === 0) onComplete([])
    })
    return () => window.cancelAnimationFrame(frame)
  }, [onComplete, tornado.x, tornado.y])

  const onGathered = (teamId: string) => {
    if (gathered.current.has(teamId)) return
    gathered.current.add(teamId)
    setPickedUp((current) => new Set(current).add(teamId))
    if (gathered.current.size !== flights.length) return
    timer.current = window.setTimeout(() => {
      setPhase('orbit')
      timer.current = window.setTimeout(() => setPhase('fling'), 2600)
    }, 350)
  }

  const onFlung = (teamId: string) => {
    if (flung.current.has(teamId)) return
    flung.current.add(teamId)
    if (flung.current.size === flights.length) {
      onComplete(flights.map(({ tile }) => tile))
    }
  }

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <div className={styles.scene} aria-hidden="true">
      <motion.img
        className={styles.tornado}
        src={`${import.meta.env.BASE_URL}img/tornado.gif`}
        alt=""
        initial={{ x: tornado.x, y: window.innerHeight + 260 }}
        animate={{
          y: !tornadoEntered
            ? window.innerHeight + 260
            : phase === 'fling'
              ? window.innerHeight + 260
              : tornadoSettled
                ? tornado.y
                : [tornado.y, tornado.y - 90, tornado.y + 90, tornado.y],
          x: !tornadoEntered
            ? tornado.x
            : phase === 'fling'
              ? tornado.x
              : tornadoSettled
                ? tornado.x
                : [tornado.x, tornado.x + 130, tornado.x - 120, tornado.x],
        }}
        transition={
          !tornadoEntered || phase === 'fling'
            ? { duration: 0.9, ease: 'easeOut' }
            : tornadoSettled
              ? { duration: 0.2 }
              : { duration: 2.4, ease: 'easeInOut' }
        }
        onAnimationComplete={() => {
          if (tornadoEntered && !tornadoSettled && phase !== 'fling') setTornadoSettled(true)
        }}
      />
      {flights.map(({ team, index, from, size, target, orbit }) => {
        const start = from
        const landing = { x: target.x - size.width / 2, y: target.y - size.height / 2 }
        return (
          <motion.div
            key={team.id}
            className={styles.pawn}
            style={{ width: size.width, height: size.height }}
            initial={{ ...start, rotate: 0, scale: 1 }}
            animate={
              phase === 'gather'
                ? tornadoSettled
                  ? {
                      x: orbit[0].x,
                      y: orbit[0].y,
                      rotate: 0,
                      scale: 1,
                    }
                  : { ...start, rotate: 0, scale: 1 }
                : phase === 'orbit'
                  ? {
                      x: orbit.map(({ x }) => x),
                      y: orbit.map(({ y }) => y),
                      rotate: [0, 360],
                      scale: pickedUp.has(team.id) ? 0.65 : 1,
                    }
                  : { ...landing, rotate: 720, scale: 0.65 }
            }
            transition={
              phase === 'gather'
                ? tornadoSettled
                  ? {
                      duration: 0.65,
                      delay: index * 0.65,
                      ease: 'easeIn',
                    }
                  : { duration: 0 }
                : phase === 'orbit'
                  ? { duration: 1.8, repeat: Infinity, ease: 'linear' }
                  : { duration: 0.9, delay: index * 0.1, ease: 'easeOut' }
            }
            onAnimationComplete={() => {
              if (phase === 'gather' && tornadoSettled) onGathered(team.id)
              if (phase === 'fling') onFlung(team.id)
            }}
          >
            <PawnIcon pawn={team.pawn} color={team.color} equipped={team.equipped} />
          </motion.div>
        )
      })}
    </div>
  )
}
