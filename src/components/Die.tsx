import { motion } from 'motion/react'
import { useEffect, useState, type CSSProperties } from 'react'
import { useT } from '../i18n/useT'
import { FACE_TRANSFORMS, faceRotation } from '../lib/die'
import { sfx } from '../lib/sfx'
import styles from './Die.module.css'

const ROLL_SECONDS = 1.4
// Seen a little from above and from the side, so it reads as a cube.
const TILT = { x: -18, y: 22 }

// Pip cells on a 3x3 grid (0-8, row by row) per die face.
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

interface DieProps {
  // Result of the roll; undefined before the first roll of a turn.
  value?: number
  // Team color, shown as a light tint.
  color: string
  rolling: boolean
  onRollEnd: () => void
  // Makes the die a button that starts the roll.
  onClick?: () => void
  // Smaller once the roll is done, to leave room in the sidebar.
  compact?: boolean
  // Highest number on the die; the faces above it repeat the low ones.
  max?: number
}

export function Die({
  value,
  color,
  rolling,
  onRollEnd,
  onClick,
  compact = false,
  max = 6,
}: DieProps) {
  const t = useT()
  const [rolls, setRolls] = useState(0)
  const [wasRolling, setWasRolling] = useState(rolling)
  // Keeps showing the last result when a new turn starts without one.
  const [face, setFace] = useState(value ?? 1)
  if (rolling !== wasRolling) {
    setWasRolling(rolling)
    if (rolling) setRolls(rolls + 1)
  }
  if (value !== undefined && value !== face) setFace(value)

  useEffect(() => {
    if (rolling) sfx.dice(ROLL_SECONDS)
  }, [rolling])

  const base = faceRotation(face)

  return (
    <div
      className={`${styles.die} ${onClick ? 'beckon' : ''} ${compact ? styles.compact : ''}`}
      style={{ '--team-color': color } as CSSProperties}
      // An img hides its children from assistive tech, so not while the roll button is inside.
      role={onClick ? undefined : 'img'}
      aria-label={onClick ? undefined : `${t('die.label')} ${rolling ? '' : (value ?? '')}`.trim()}
    >
      <div className={styles.shadow} />
      <motion.div
        className={styles.scene}
        initial={false}
        animate={rolling ? { y: [0, -60, 0, -18, 0] } : { y: 0 }}
        transition={{ duration: ROLL_SECONDS, ease: 'easeOut' }}
      >
        <motion.div
          className={styles.cube}
          initial={false}
          animate={{
            rotateX: base.x + TILT.x + rolls * 720,
            rotateY: base.y + TILT.y + rolls * 1080,
          }}
          transition={{ duration: ROLL_SECONDS, ease: [0.2, 0.7, 0.3, 1] }}
          onAnimationComplete={() => {
            if (rolling) onRollEnd()
          }}
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className={styles.face}
              style={{ transform: `${FACE_TRANSFORMS[n]} translateZ(4rem)` }}
            >
              {Array.from({ length: 9 }, (_, cell) => (
                <span
                  key={cell}
                  className={PIPS[((n - 1) % max) + 1].includes(cell) ? styles.pip : undefined}
                />
              ))}
            </div>
          ))}
        </motion.div>
      </motion.div>
      {onClick && (
        <button
          type="button"
          className={styles.hit}
          aria-label={t('turn.roll')}
          onClick={onClick}
        />
      )}
    </div>
  )
}
