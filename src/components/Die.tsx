import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useT } from '../i18n/useT'
import styles from './Die.module.css'

const ROLL_SECONDS = 1.2
const SHUFFLE_MS = 90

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
  rolling: boolean
  onRollEnd: () => void
}

export function Die({ value, rolling, onRollEnd }: DieProps) {
  const t = useT()
  const [shown, setShown] = useState<number | undefined>(value)

  // While rolling, flick through random faces; the real result shows afterwards.
  useEffect(() => {
    if (!rolling) return
    const timer = setInterval(() => setShown(1 + Math.floor(Math.random() * 6)), SHUFFLE_MS)
    return () => clearInterval(timer)
  }, [rolling])

  const face = rolling ? shown : value
  const pips = face === undefined ? [] : (PIPS[face] ?? [])

  return (
    <motion.div
      key={rolling ? 'rolling' : 'idle'}
      className={styles.die}
      role="img"
      aria-label={`${t('die.label')} ${face ?? ''}`.trim()}
      initial={rolling ? { rotate: 0, scale: 1 } : false}
      animate={rolling ? { rotate: 720, scale: [1, 1.3, 1] } : { rotate: 0, scale: 1 }}
      transition={{ duration: ROLL_SECONDS, ease: 'easeOut' }}
      onAnimationComplete={() => {
        if (rolling) onRollEnd()
      }}
    >
      {face === undefined ? (
        <span className={styles.unknown}>?</span>
      ) : (
        Array.from({ length: 9 }, (_, cell) => (
          <span key={cell} className={pips.includes(cell) ? styles.pip : undefined} />
        ))
      )}
    </motion.div>
  )
}
