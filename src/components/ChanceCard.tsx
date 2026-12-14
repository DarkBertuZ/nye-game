import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import type { ChanceCardDef } from '../config/types'
import styles from './ChanceCard.module.css'

interface ChanceCardProps {
  card: ChanceCardDef
  currencySymbol: string
  revealed: boolean
  onReveal: () => void
  onContinue: () => void
  text: string
  continueLabel: string
  label: string
}

export function ChanceCard({
  card,
  currencySymbol,
  revealed,
  onReveal,
  onContinue,
  text,
  continueLabel,
  label,
}: ChanceCardProps) {
  const [flipping, setFlipping] = useState(false)
  const completed = useRef(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setFlipping(true), 450)
    return () => window.clearTimeout(timer)
  }, [])

  const effect =
    card.type === 'all-money' ? text.replace('{amount}', `${currencySymbol}${card.amount}`) : text

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={label}>
      <div className={styles.scene}>
        <motion.div
          className={styles.card}
          initial={{ rotateY: 0 }}
          animate={{ rotateY: flipping ? 180 : 0 }}
          transition={{ duration: 0.9, ease: [0.2, 0.75, 0.25, 1] }}
          onAnimationComplete={() => {
            if (flipping && !completed.current) {
              completed.current = true
              onReveal()
            }
          }}
        >
          <div className={`${styles.face} ${styles.back}`} aria-hidden="true">
            <span className={styles.question}>?</span>
            <span className={styles.sparkle}>✦</span>
            <span className={styles.sparkleSmall}>✧</span>
          </div>
          <div className={`${styles.face} ${styles.front}`}>
            {revealed ? (
              <>
                <h2>{label}</h2>
                <p>{effect}</p>
                <button className="btn large" onClick={onContinue}>
                  {continueLabel}
                </button>
              </>
            ) : (
              <span className={styles.question}>?</span>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
