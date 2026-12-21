import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { useT } from '../i18n/useT'
import { sfx } from '../lib/sfx'
import type { SantaSceneState } from '../store/gameStore'
import { SantaGift } from './Board'
import styles from './SantaScene.module.css'

const image = `${import.meta.env.BASE_URL}img/eriksanta`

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
    if (scene.stage === 'expanding') return
    const timers: number[] = []
    const at = (ms: number, action: () => void) => timers.push(window.setTimeout(action, ms))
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
      at(3000, () => setGlance(url))
      at(5000, () => setGlance(undefined))
      at(6000, () => setTarget(finishTarget(finish)))
    }
    at(reduced ? 1250 : intro ? 7600 : 2000, () => onAdvance(scene))
    return () => {
      timers.forEach(window.clearTimeout)
      controller.abort()
      if (url) URL.revokeObjectURL(url)
      if (stop) stop()
    }
  }, [scene, finish, intro, outro, onAdvance, reduced])

  const flight = target && {
    x: [0, target.x, side],
    y: [0, Math.max(-height * 0.4, target.y - height * 0.15), height * 0.42],
  }
  const face = reduced
    ? { x: side, y: height * 0.25, scale: 0.36 }
    : outro
      ? { x: side, y: [height * 0.42, below, height * 0.48, height * 0.48, below], scale: 0.36 }
      : flight
        ? { ...flight, scale: [1, 0.21, 0.36] }
        : intro
          ? { y: [below, below, peek, peek, 0, 0], scale: [1, 1, 1, 1, 1.06, 1] }
          : { x: side, y: height * 0.42, scale: 0.36 }
  const transition = reduced
    ? { duration: 0 }
    : outro
      ? { duration: 2, times: [0, 0.35, 0.6, 0.8, 1] }
      : flight
        ? { duration: 1.6, times: [0, 0.45, 1] }
        : { duration: 6, times: [0, 2 / 6, 3 / 6, 5 / 6, 0.88, 1] }

  return (
    <div className={`${styles.scene} ${intro ? styles.intro : ''}`}>
      {!reduced && <div className={styles.snow} />}
      {flight &&
        intro &&
        Array.from({ length: 12 }, (_, index) => (
          <motion.span
            key={index}
            className={styles.spark}
            initial={{ opacity: 0 }}
            animate={{ ...flight, opacity: [0, 1, 0], rotate: 360 }}
            transition={{ duration: 1.6, delay: index * 0.036, times: [0, 0.45, 1] }}
            style={{ marginTop: `${(index % 3) * 0.65}rem`, scale: 1 - index * 0.05 }}
          />
        ))}
      <motion.div
        aria-hidden="true"
        className={styles.face}
        style={{ height: faceHeight }}
        initial={reduced ? false : { x: 0, y: below, scale: 1 }}
        animate={face}
        transition={{ ...transition, ease: 'easeInOut' }}
      >
        <img src={`${image}.png`} alt="" />
        {glance && <img src={glance} alt="" />}
      </motion.div>
      {intro && (reduced || target) && (
        <motion.svg
          aria-hidden="true"
          className={styles.gift}
          viewBox="-15 -15 130 130"
          width={target?.size ?? '7rem'}
          height={target?.size ?? '7rem'}
          initial={
            target ? { x: target.x, y: target.y - height * 0.14, scale: 0, rotate: -25 } : false
          }
          animate={target ? { y: target.y, scale: [0, 1.6, 1], rotate: target.angle } : { x: side }}
          transition={{ delay: 0.72, duration: 0.88, ease: 'easeIn' }}
        >
          <SantaGift />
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
