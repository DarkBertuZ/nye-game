import { useEffect, useEffectEvent, useState } from 'react'
import { useT } from '../i18n/useT'
import { sfx } from '../lib/sfx'
import styles from './IntroScene.module.css'

const START_MS = 400
const WORD_MS = 900
// When a falling word hits its place; matches the 70% keyframe of the 450 ms fall.
const IMPACT_MS = 315
const HOLD_MS = 1500
const GO_MS = 3500

// "DIT IS DE (logo) NIEUWJAARSQUIZ." falls in word by word, then the game starts.
export function IntroScene({ onDone }: { onDone: () => void }) {
  const t = useT()
  const [go, setGo] = useState(false)
  const before = t('intro.before').split(' ')
  const after = t('intro.after').split(' ')
  const count = before.length + 1 + after.length
  const done = useEffectEvent(onDone)

  useEffect(() => {
    const goAt = START_MS + count * WORD_MS + HOLD_MS
    const impact = sfx.preloadImpact()
    const timers = Array.from({ length: count }, (_, i) =>
      window.setTimeout(() => impact.play(), START_MS + i * WORD_MS + IMPACT_MS),
    )
    timers.push(
      window.setTimeout(() => {
        setGo(true)
        sfx.boom()
        sfx.start()
      }, goAt),
      window.setTimeout(() => done(), goAt + GO_MS),
    )
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [count])

  const fall = (index: number) => ({ animationDelay: `${START_MS + index * WORD_MS}ms` })
  const words = (list: string[], offset: number) =>
    list.map((word, i) => (
      <span key={word} className={styles.word} style={fall(offset + i)}>
        {word}
      </span>
    ))

  return (
    <div className={styles.scene} role="alert">
      {go ? (
        <p className={styles.go}>{t('intro.go')}</p>
      ) : (
        <>
          <p className={styles.row}>{words(before, 0)}</p>
          <img
            className={`${styles.word} ${styles.logo}`}
            style={fall(before.length)}
            src={`${import.meta.env.BASE_URL}img/logo.png`}
            alt={t('app.title')}
          />
          <p className={styles.row}>{words(after, before.length + 1)}</p>
        </>
      )}
    </div>
  )
}
