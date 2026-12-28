import { motion } from 'motion/react'
import { useEffect } from 'react'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import { sfx } from '../lib/sfx'
import styles from './ShieldScene.module.css'

interface ShieldSceneProps {
  teamName: string
  // Label of the wheel result that bounces off.
  attack: string
  onDone?: () => void
}

// Fractions of the scene: the attack hits the shield, which later breaks in two.
const HIT = 0.36
const BREAK = 0.74

export function ShieldScene({ teamName, attack, onDone }: ShieldSceneProps) {
  const t = useT()
  const ms = gameConfig.animation.shieldMs
  const duration = ms / 1000

  useEffect(() => {
    const timers = [
      window.setTimeout(() => sfx.whoosh(), ms * (HIT - 0.14)),
      window.setTimeout(() => {
        sfx.jailClank()
        sfx.sparkle()
      }, ms * HIT),
      window.setTimeout(() => sfx.shieldBreak(), ms * BREAK),
    ]
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [ms])

  return (
    <motion.div
      className={styles.scene}
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration, times: [0, 0.06, 0.92, 1], ease: 'linear' }}
      onAnimationComplete={onDone}
    >
      <div className={styles.stage}>
        <motion.div
          className={styles.ring}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: [0.4, 2.4], opacity: [0.9, 0] }}
          transition={{ delay: duration * HIT, duration: duration * 0.22, ease: 'easeOut' }}
        />
        <motion.div
          className={styles.shield}
          initial={{ scale: 0, x: '0rem', rotate: 0 }}
          animate={{
            scale: [0, 1.15, 1, 1, 0.9, 1.08, 1],
            x: ['0rem', '0rem', '0rem', '0rem', '-3rem', '0.5rem', '0rem'],
            rotate: [0, 0, 0, 0, -8, 2, 0],
          }}
          transition={{
            duration: duration * 0.56,
            times: [0, 0.2, 0.28, HIT / 0.56, HIT / 0.56 + 0.08, HIT / 0.56 + 0.2, 1],
          }}
        >
          {[-1, 1].map((side) => (
            <motion.img
              key={side}
              className={side < 0 ? styles.left : styles.right}
              src={`${import.meta.env.BASE_URL}img/shield.png`}
              alt=""
              initial={{ x: '0rem', y: '0rem', rotate: 0, opacity: 1 }}
              animate={{
                x: `${side * 7}rem`,
                y: '12rem',
                rotate: side * 35,
                opacity: [1, 1, 0],
              }}
              transition={{ delay: duration * BREAK, duration: duration * 0.2, ease: 'easeIn' }}
            />
          ))}
        </motion.div>
        <motion.span
          className={styles.attack}
          initial={{ x: '60vw', y: '0rem', rotate: 0, opacity: 1 }}
          animate={{
            x: ['60vw', '60vw', '11rem', '34rem'],
            y: ['0rem', '0rem', '0rem', '-20rem'],
            rotate: [0, 0, 0, 220],
            opacity: [1, 1, 1, 0],
          }}
          transition={{
            duration: duration * 0.6,
            times: [0, (HIT - 0.14) / 0.6, HIT / 0.6, 1],
            ease: ['linear', 'easeIn', 'easeOut'],
          }}
        >
          {attack}
        </motion.span>
      </div>
      <motion.div
        className={styles.caption}
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: 1, scale: [0, 1.25, 1] }}
        transition={{ delay: duration * HIT, duration: duration * 0.12 }}
      >
        <strong>{t('shield.blocked')}</strong>
        <span>{teamName}</span>
      </motion.div>
    </motion.div>
  )
}
