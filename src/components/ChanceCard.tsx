import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import type { ChanceCardDef } from '../config/types'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import type { MessageKey } from '../i18n'
import { sfx } from '../lib/sfx'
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
  onClaimFreeCosmetic?: (id: import('../config/types').CosmeticId) => void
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
  onClaimFreeCosmetic,
}: ChanceCardProps) {
  const [flipping, setFlipping] = useState(false)
  const [claimed, setClaimed] = useState(false)
  const t = useT()
  const completed = useRef(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      sfx.sparkle()
      setFlipping(true)
    }, 450)
    return () => window.clearTimeout(timer)
  }, [])

  const effect =
    card.type === 'all-money' || card.type === 'start-money'
      ? text.replace('{amount}', `${currencySymbol}${card.amount}`)
      : text
  const effectClass =
    effect.length > 90 ? styles.effectVeryLong : effect.length > 50 ? styles.effectLong : undefined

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
            <h2>{label}</h2>
            <p className={effectClass}>{effect}</p>
            {revealed && card.type === 'free-item' && onClaimFreeCosmetic && (
              <div className={styles.itemChoices}>
                {gameConfig.shop.cosmetics.map((item) => (
                  <button
                    key={item.id}
                    className="btn secondary"
                    disabled={claimed}
                    onClick={() => {
                      onClaimFreeCosmetic(item.id)
                      setClaimed(true)
                    }}
                  >
                    {t(`cosmetic.${item.id}` as MessageKey)}
                  </button>
                ))}
              </div>
            )}
            {flipping && (
              <button className="btn large" disabled={!revealed} onClick={onContinue}>
                {continueLabel}
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
