import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Team } from '../store/gameStore'
import { sfx } from '../lib/sfx'
import { PawnIcon } from './Pawn'
import styles from './JailScene.module.css'

interface Point {
  x: number
  y: number
}

export function JailScene({
  team,
  onPickup,
  onComplete,
}: {
  team: Team
  onPickup: () => void
  onComplete: () => void
}) {
  const [points, setPoints] = useState<{ from: Point; to: Point }>()
  const reducedMotion = useReducedMotion()
  const callbacks = useRef({ onPickup, onComplete })
  callbacks.current = { onPickup, onComplete }

  useEffect(() => {
    let frame = 0
    frame = window.requestAnimationFrame(() => {
      const source = document.querySelector<HTMLElement>(`[data-team-pawn="${team.id}"]`)
      const target = document.querySelector<HTMLElement>('[data-jail-cell]')
      if (!source || !target) {
        callbacks.current.onPickup()
        callbacks.current.onComplete()
        return
      }
      const center = (element: HTMLElement) => {
        const rect = element.getBoundingClientRect()
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      }
      const from = center(source)
      const to = center(target)
      sfx.police()
      callbacks.current.onPickup()
      setPoints({ from, to })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [team.id])

  if (!points) return null
  return (
    <div className={styles.scene} aria-hidden="true">
      <motion.div
        className={styles.officer}
        initial={{ x: points.from.x - 24, y: points.from.y - 24 }}
        animate={{ x: points.to.x - 24, y: points.to.y - 24 }}
        transition={{ duration: reducedMotion ? 0.4 : 2.2, ease: [0.2, 0.7, 0.3, 1] }}
        onAnimationComplete={onComplete}
      >
        <img
          className={styles.officerImage}
          src={`${import.meta.env.BASE_URL}img/police.png`}
          alt=""
        />
        <PawnIcon
          className={styles.carriedPawn}
          pawn={team.pawn}
          color={team.color}
          equipped={team.equipped}
        />
      </motion.div>
    </div>
  )
}
