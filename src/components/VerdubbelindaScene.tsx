import { motion } from 'motion/react'
import { useEffect } from 'react'
import { gameConfig } from '../config/game.config'
import { sfx } from '../lib/sfx'
import styles from './VerdubbelindaScene.module.css'

interface VerdubbelindaSceneProps {
  // The roll before doubling.
  value: number
  onDone?: () => void
}

// Fractions of the scene: the number splits in two, and the halves collide into the doubled one.
const SPLIT = 0.34
const MERGE = 0.6

export function VerdubbelindaScene({ value, onDone }: VerdubbelindaSceneProps) {
  const ms = gameConfig.animation.verdubbelindaMs
  const duration = ms / 1000

  useEffect(() => {
    sfx.whoosh()
    const timers = [
      window.setTimeout(() => sfx.pop(), ms * SPLIT),
      window.setTimeout(() => {
        sfx.explosion()
        sfx.sparkle()
      }, ms * MERGE),
    ]
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [ms])

  return (
    <motion.div
      className={styles.scene}
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration, times: [0, 0.06, 0.92, 1] }}
      onAnimationComplete={onDone}
    >
      <motion.img
        className={styles.image}
        src={`${import.meta.env.BASE_URL}img/verdubbelinda.png`}
        alt=""
        initial={{ x: '-100vw', rotate: -25, scale: 1 }}
        animate={{
          x: ['-100vw', '0vw', '0vw', '0vw', '0vw'],
          rotate: [-25, 6, -4, 0, 0],
          scale: [1, 1, 1, 1.25, 1.1],
        }}
        transition={{ duration, times: [0, 0.18, SPLIT, MERGE + 0.04, MERGE + 0.14] }}
      />
      <div className={styles.numbers}>
        {[-1, 1].map((side) => (
          <motion.span
            key={side}
            className={styles.number}
            initial={{ x: '0rem', opacity: 0, scale: 0 }}
            animate={{
              x: ['0rem', '0rem', `${side * 6}rem`, `${side * 6}rem`, '0rem'],
              opacity: [0, 1, 1, 1, 0],
              scale: [0, 1, 1, 1, 0.8],
            }}
            transition={{ duration: duration * MERGE, times: [0.25, 0.4, 0.68, 0.85, 1] }}
          >
            {value}
          </motion.span>
        ))}
        <motion.span
          className={`${styles.number} ${styles.doubled}`}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: [0, 1.7, 1.3] }}
          transition={{
            delay: duration * MERGE,
            duration: duration * 0.16,
            opacity: { delay: duration * MERGE, duration: 0.01 },
          }}
        >
          {value * 2}
        </motion.span>
      </div>
    </motion.div>
  )
}
