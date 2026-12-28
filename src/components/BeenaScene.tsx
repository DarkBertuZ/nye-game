import { useAnimate, useReducedMotion } from 'motion/react'
import { useEffect, useEffectEvent, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import { sfx } from '../lib/sfx'
import type { Team } from '../store/gameStore'
import styles from './BeenaScene.module.css'

interface BeenaSceneProps {
  victim: Team
  // Its pawn is in the cell instead of on the board.
  jailed: boolean
  onSting: () => void
  onDone: () => void
}

// Height of each flight across the screen, as a fraction of the window.
const FLIGHTS = [0.3, 0.65, 0.4]
const FLIGHT_S = 1.4
// Tilted this far the stinger points down; its tip is then at this offset from the middle of the
// image, as a fraction of the width.
const STING_ANGLE = 60
const STINGER = { x: 0.05, y: 0.33 }

export function BeenaScene({ victim, jailed, onSting, onDone }: BeenaSceneProps) {
  const t = useT()
  const [bee, animate] = useAnimate<HTMLImageElement>()
  const [stung, setStung] = useState(false)
  const reducedMotion = useReducedMotion()
  const sting = useEffectEvent(() => {
    setStung(true)
    onSting()
  })

  useEffect(() => {
    let cancelled = false
    const stopBuzz = sfx.bee()

    const run = async () => {
      const width = bee.current.offsetWidth
      const { innerWidth, innerHeight } = window
      const left = -width
      const right = innerWidth + width
      // The image faces left, so it is mirrored on the way to the right.
      for (const [i, height] of (reducedMotion ? [] : FLIGHTS).entries()) {
        const toRight = i % 2 === 0
        await animate(
          bee.current,
          {
            x: toRight ? [left, right] : [right, left],
            y: [0, -0.14, 0.1, -0.1, 0].map((wave) => (height + wave) * innerHeight),
            scaleX: toRight ? -1 : 1,
          },
          {
            duration: FLIGHT_S,
            ease: 'easeInOut',
            x: { duration: FLIGHT_S, ease: 'linear' },
            scaleX: { duration: 0 },
          },
        )
        if (cancelled) return
      }

      const pawn = document
        .querySelector(jailed ? '[data-jail-cell]' : `[data-team-pawn="${CSS.escape(victim.id)}"]`)
        ?.getBoundingClientRect()
      const x = (pawn ? pawn.left + pawn.width / 2 : innerWidth / 2) - STINGER.x * width
      const y = (pawn ? pawn.top + pawn.height / 4 : innerHeight / 2) - STINGER.y * width
      await animate(
        bee.current,
        { x: [right, x], y: [innerHeight * 0.3, y - 90], rotate: [0, STING_ANGLE], scaleX: 1 },
        { duration: 1.1, ease: 'easeOut', scaleX: { duration: 0 } },
      )
      if (cancelled) return
      await animate(bee.current, { y }, { duration: 0.15, ease: 'easeIn' })
      if (cancelled) return
      sfx.pop()
      sting()
      await animate(bee.current, { y: y - 90 }, { duration: 0.4, ease: 'easeOut' })
      if (cancelled) return
      await animate(
        bee.current,
        { x: left, y: innerHeight * 0.1, rotate: 0 },
        { duration: 1.2, ease: 'easeIn' },
      )
      stopBuzz()
    }
    void run()

    return () => {
      cancelled = true
      stopBuzz()
    }
  }, [animate, bee, jailed, reducedMotion, victim.id])

  return (
    <div className={styles.scene}>
      <img
        ref={bee}
        className={styles.bee}
        style={{ transform: 'translateX(-100vw)' }}
        src={`${import.meta.env.BASE_URL}img/beena.gif`}
        alt=""
      />
      <div role="status">
        {stung && (
          <div className={styles.message}>
            <p>{t('beena.stung', { name: victim.name, turns: gameConfig.sting.turns })}</p>
            <button type="button" className="btn" onClick={onDone}>
              {t('question.continue')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
