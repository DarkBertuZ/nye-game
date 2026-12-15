import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Team } from '../store/gameStore'
import { sfx } from '../lib/sfx'
import { PawnIcon } from './Pawn'
import styles from './JailCell.module.css'

const pieceCount = 6
const barClasses = [styles.bar1, styles.bar2, styles.bar3, styles.bar4]

export function JailCell({
  teams,
  hiddenPawnTeamIds = [],
  building = false,
  onBuilt,
}: {
  teams: Team[]
  hiddenPawnTeamIds?: string[]
  building?: boolean
  onBuilt?: () => void
}) {
  const [buildStep, setBuildStep] = useState(-1)
  const reducedMotion = useReducedMotion()
  const callback = useRef(onBuilt)
  const completed = useRef(false)
  callback.current = onBuilt

  useEffect(() => {
    if (!building) {
      setBuildStep(-1)
      completed.current = false
      return
    }
    completed.current = false
    let step = 0
    const timers: number[] = []
    const dropNext = () => {
      setBuildStep(step)
      sfx.jailClank()
      step++
      if (step < pieceCount) timers.push(window.setTimeout(dropNext, reducedMotion ? 180 : 420))
    }
    timers.push(window.setTimeout(dropNext, 40))
    return () => timers.forEach(window.clearTimeout)
  }, [building, reducedMotion])

  if (teams.length === 0 && !building) return null
  const show = (index: number) => !building || buildStep >= index
  const pieceProps = (index: number) => ({
    initial: building ? { y: -110, opacity: 0 } : false,
    animate: show(index) ? { y: 0, opacity: 1 } : { y: -110, opacity: 0 },
    transition: reducedMotion
      ? { duration: 0.15, ease: 'easeOut' as const }
      : { type: 'spring' as const, stiffness: 420, damping: 16 },
  })

  return (
    <div
      className={styles.cell}
      data-jail-cell
      aria-label={`Jail: ${teams.map(({ name }) => name).join(', ')}`}
      title={teams.map(({ name }) => name).join(', ')}
    >
      {show(0) && <motion.span className={styles.floor} {...pieceProps(0)} />}
      <div className={styles.pawns}>
        {teams.map((team) => (
          <span
            key={team.id}
            className={styles.pawnSlot}
            style={{ opacity: hiddenPawnTeamIds.includes(team.id) ? 0 : 1 }}
          >
            <PawnIcon
              className={styles.pawn}
              pawn={team.pawn}
              color={team.color}
              equipped={team.equipped}
            />
          </span>
        ))}
      </div>
      {[1, 2, 3, 4].map((index) =>
        show(index) ? (
          <motion.span
            key={index}
            className={`${styles.bar} ${barClasses[index - 1]}`}
            {...pieceProps(index)}
          />
        ) : null,
      )}
      {show(5) && (
        <motion.span
          className={styles.roof}
          {...pieceProps(5)}
          onAnimationComplete={() => {
            if (building && !completed.current && buildStep >= 5) {
              completed.current = true
              callback.current?.()
            }
          }}
        >
          <span className={styles.label} aria-hidden="true">
            JAIL
          </span>
        </motion.span>
      )}
    </div>
  )
}
