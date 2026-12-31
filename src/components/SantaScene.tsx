import { motion, type TargetAndTransition, type Transition, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import { sfx } from '../lib/sfx'
import type { SantaSceneState } from '../store/gameStore'
import { SantaStriker } from './Board'
import styles from './SantaScene.module.css'

const image = `${import.meta.env.BASE_URL}img/eriksanta`
const laughAt = 5
const flightAt = 6.1
const flightDuration = 1.5
const release = 0.6
const impact = 1.2

function flightTransition(delay = 0): Transition {
  const timing = { delay, duration: flightDuration, times: [0, release / flightDuration, 1] }
  return {
    ...timing,
    ease: ['easeOut', 'easeInOut'],
    x: { ...timing, ease: ['easeInOut', 'easeOut'] },
  }
}

function finishTarget(index: number) {
  const tile = document.querySelector<SVGGElement>(`[data-tile="${index}"]`)
  const matrix = tile?.getScreenCTM?.()
  if (!matrix) return
  const point = new DOMPoint(50, 50).matrixTransform(matrix)
  return {
    x: point.x - window.innerWidth / 2,
    y: point.y - window.innerHeight / 2,
    size: Math.hypot(matrix.a, matrix.b) * 130,
    angle: Math.atan2(matrix.b, matrix.a) * (180 / Math.PI),
  }
}

interface SantaSceneProps {
  scene: SantaSceneState
  finish: number
  onAdvance: (scene: SantaSceneState) => void
}

export function SantaScene({ scene, finish, onAdvance }: SantaSceneProps) {
  const t = useT()
  const [reduced] = useState(Boolean(useReducedMotion()))
  const [glance, setGlance] = useState<string>()
  const [target, setTarget] = useState<ReturnType<typeof finishTarget>>()
  const intro = scene.stage === 'intro'
  const outro = scene.stage === 'outro'
  const height = window.innerHeight
  const width = window.innerWidth
  const faceHeight = Math.min(height * 0.96, width * 1.3)
  const below = (height + faceHeight) / 2
  const peek = height / 2 - faceHeight * 0.07
  const side = width / 2 - Math.min(width / 80, height / 45) * 12

  useEffect(() => {
    if (!reduced) return sfx.prepareSanta()
  }, [reduced])

  useEffect(() => {
    if (scene.stage === 'expanding') return
    const timers: number[] = []
    const at = (seconds: number, action: () => void) =>
      timers.push(window.setTimeout(action, seconds * 1000))
    const stop = !reduced && sfx.santaBells(outro)
    let url: string | undefined
    const controller = new AbortController()
    if (intro && !reduced) {
      fetch(`${image}-glance.webp`, { signal: controller.signal })
        .then((response) => response.blob())
        .then((blob) => {
          if (!controller.signal.aborted) url = URL.createObjectURL(blob)
        })
        .catch(() => {})
      at(3, () => setGlance(url))
      at(laughAt, () => {
        setGlance(undefined)
        sfx.santaCue('laugh')
      })
      at(flightAt, () => {
        const destination = finishTarget(finish)
        if (!destination) return
        setTarget(destination)
        sfx.santaCue('fly')
        at(impact, () => sfx.santaCue('tap1'))
      })
    }
    at(reduced ? 1.25 : intro ? flightAt + flightDuration : 2, () => onAdvance(scene))
    return () => {
      timers.forEach(window.clearTimeout)
      controller.abort()
      if (url) URL.revokeObjectURL(url)
      if (stop) stop()
    }
  }, [scene, finish, intro, outro, onAdvance, reduced])

  const direction = target && target.x < 0 ? -1 : 1
  const perch = height * 0.42
  const flight = intro &&
    target && {
      x: [0, target.x - direction * target.size, side],
      y: [0, Math.max(-height * 0.37, target.y - target.size * 1.2), perch],
    }
  let face: TargetAndTransition
  if (reduced) {
    face = { x: side, y: height * 0.25, scale: 0.36, transition: { duration: 0 } }
  } else if (outro) {
    const hidden = height / 2 + faceHeight * 0.2
    face = {
      x: side,
      y: [perch, perch * 0.93, hidden, perch, perch * 1.06, hidden],
      rotate: [0, -4, 3, -9, -5, 0],
      scale: 0.36,
      transition: { duration: 2, times: [0, 0.08, 0.36, 0.61, 0.8, 1], ease: 'easeInOut' },
    }
  } else if (flight) {
    face = {
      ...flight,
      scale: [1, 0.21, 0.36],
      rotate: [0, direction * -14, 0],
      transition: flightTransition(),
    }
  } else if (intro) {
    const beats = [0, 2, 3, laughAt, 5.14, 5.25, 5.38, 5.49, 5.65, flightAt]
    face = {
      y: [below, below, peek, peek, 0, height * 0.03, 0, height * 0.03, 0, 0],
      scale: [1, 1, 1, 1, 1.04, 0.99, 1.03, 0.99, 1.04, 1],
      transition: {
        duration: flightAt,
        times: beats.map((beat) => beat / flightAt),
        ease: 'easeInOut',
      },
    }
  } else {
    face = { x: side, y: perch, scale: 0.36, rotate: 0 }
  }

  return (
    <div className={`${styles.scene} ${intro ? styles.intro : ''}`}>
      {!reduced && <div className={styles.snow} />}
      {flight &&
        Array.from({ length: 12 }, (_, index) => (
          <motion.span
            key={index}
            className={styles.spark}
            initial={{ opacity: 0 }}
            animate={{ ...flight, opacity: [0, 1, 0], rotate: [0, 135, 360] }}
            transition={flightTransition(index * 0.026)}
            style={{ marginTop: `${((index % 5) - 2) * 1.2}rem`, scale: 1 - index * 0.055 }}
          />
        ))}
      <motion.div
        aria-hidden="true"
        className={styles.face}
        style={{ height: faceHeight }}
        initial={reduced ? false : { x: 0, y: below, scale: 1 }}
        animate={face}
      >
        <img src={`${image}.png`} alt="" />
        {glance && <img src={glance} alt="" />}
      </motion.div>
      {intro && (reduced || target) && (
        <motion.svg
          aria-hidden="true"
          className={styles.striker}
          viewBox="-15 -15 130 130"
          width={target?.size ?? '7rem'}
          height={target?.size ?? '7rem'}
          initial={flight ? { x: flight.x[1], y: flight.y[1], scale: 0 } : false}
          animate={
            flight && target
              ? {
                  x: target.x,
                  y: [
                    flight.y[1],
                    Math.max(-height / 2 + target.size * 0.8, flight.y[1] - target.size * 0.35),
                    target.y,
                    target.y + target.size * 0.08,
                    target.y - target.size * 0.14,
                    target.y,
                  ],
                  scale: [0, 1.45, 1, 1, 1, 1],
                  rotate: [-350 * direction, -160 * direction, target.angle],
                }
              : { x: side }
          }
          transition={{
            delay: release,
            duration: flightDuration - release,
            times: [0, 0.24, (impact - release) / (flightDuration - release), 0.73, 0.86, 1],
            ease: ['easeOut', 'easeIn', 'easeOut', 'easeOut', 'easeIn'],
            x: { delay: release, duration: impact - release, ease: 'easeOut' },
            rotate: { delay: release, duration: impact - release, ease: 'easeInOut' },
          }}
        >
          <SantaStriker />
        </motion.svg>
      )}
      {outro && (
        <div role="status" className={styles.banner}>
          <strong>{t('santa.title')}</strong>
          {t('santa.gift', { count: gameConfig.companion.extend.tiles })}
        </div>
      )}
    </div>
  )
}
