import type { Logo } from '../data/logos'
import styles from './QuestionCard.module.css'

// Light card: many brand colours are black or dark and would vanish on the dark theme.
export function LogoImage({ logo }: { logo: Logo }) {
  return (
    <div className={styles.logo}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d={logo.path}
          fill={logo.hex.toUpperCase() === 'FFFFFF' ? '#000000' : `#${logo.hex}`}
        />
      </svg>
    </div>
  )
}
