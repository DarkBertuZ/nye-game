import { useEffect, useState } from 'react'
import { useT } from '../i18n/useT'
import { sfx } from '../lib/sfx'
import styles from './DuelScene.module.css'
import { useMegaWheelSegments } from './useMegaWheelSegments'
import { Wheel } from './Wheel'

interface MegaWheelDemoProps {
  onClose: () => void
}

export function MegaWheelDemo({ onClose }: MegaWheelDemoProps) {
  const t = useT()
  const [upgraded, setUpgraded] = useState(false)
  const megaWheelSegments = useMegaWheelSegments(upgraded)
  const [introFinished, setIntroFinished] = useState(false)
  const [result, setResult] = useState<string>()

  useEffect(() => {
    let trackFinished = false
    let entranceFinished = false
    let advanced = false
    const advanceWhenReady = () => {
      if (trackFinished && entranceFinished && !advanced) {
        advanced = true
        setIntroFinished(true)
      }
    }
    const stopRockTrack = sfx.rockIntro(() => {
      trackFinished = true
      advanceWhenReady()
    })
    const entranceTimer = window.setTimeout(() => {
      entranceFinished = true
      advanceWhenReady()
    }, 4300)
    return () => {
      window.clearTimeout(entranceTimer)
      stopRockTrack()
    }
  }, [])

  return (
    <div
      className={`${styles.overlay} ${styles.demoOverlay}`}
      role="dialog"
      aria-modal="true"
      aria-live="polite"
    >
      <section className={`${styles.panel} ${styles.demoPanel}`}>
        <h1 className={styles.wheelTitle}>{t('duel.wheelTitle')}</h1>
        <p className={styles.progress}>
          {introFinished ? t('duel.demoSpin') : t('duel.rockstars')}
        </p>
        <div
          className={`${styles.wheelStage} ${styles.demoWheelStage} ${introFinished ? '' : styles.wheelEntering}`}
        >
          <div className={styles.spotlights} aria-hidden="true" />
          {!introFinished && (
            <div className={styles.rockstars} aria-hidden="true">
              <div className={styles.rockstar}>
                <img src={`${import.meta.env.BASE_URL}img/rockstar.png`} alt="" />
              </div>
              <div className={`${styles.rockstar} ${styles.rockstarRight}`}>
                <img src={`${import.meta.env.BASE_URL}img/rockstar.png`} alt="" />
              </div>
            </div>
          )}
          <div className={`${styles.wheel} ${styles.demoWheel}`}>
            <Wheel
              key={String(upgraded)}
              large
              disabled={!introFinished}
              segments={megaWheelSegments}
              onResult={({ id, label }) => {
                setResult(label)
                if (id === 'wheel-upgrade') setUpgraded(true)
              }}
            />
          </div>
        </div>
        {result && <p className={styles.progress}>{t('duel.demoResult', { result })}</p>}
        <button type="button" className={styles.continue} onClick={onClose}>
          {t('companion.closeDemo')}
        </button>
      </section>
    </div>
  )
}
