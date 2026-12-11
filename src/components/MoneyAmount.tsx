import { useState } from 'react'
import { gameConfig } from '../config/game.config'
import styles from './MoneyAmount.module.css'

interface Delta {
  id: number
  amount: number
}

// `quiet` suppresses the +/- popups, for amounts that tick through an animation.
export function MoneyAmount({ amount, quiet }: { amount: number; quiet?: boolean }) {
  const [previous, setPrevious] = useState(amount)
  const [deltas, setDeltas] = useState<Delta[]>([])
  const currency = gameConfig.economy.currencySymbol
  if (amount !== previous) {
    setPrevious(amount)
    if (!quiet) {
      setDeltas((current) => [
        ...current,
        { id: (current.at(-1)?.id ?? 0) + 1, amount: amount - previous },
      ])
    }
  }

  return (
    <span className={styles.money} data-team-money>
      {currency}
      {amount}
      <span className={styles.deltas} aria-hidden="true">
        {deltas.map((delta) => (
          <span
            className={`${styles.delta} ${delta.amount < 0 ? styles.loss : styles.gain}`}
            key={delta.id}
            onAnimationEnd={() =>
              setDeltas((current) => current.filter(({ id }) => id !== delta.id))
            }
          >
            {delta.amount < 0 ? '−' : '+'}
            {currency}
            {Math.abs(delta.amount)}
          </span>
        ))}
      </span>
    </span>
  )
}
