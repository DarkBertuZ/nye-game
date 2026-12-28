import { useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import styles from './CursorTrail.module.css'

const COLORS = ['#fff', '#ffe9a8', '#ffd166', '#ff9f1c']
const MAX_SPARKS = 400
const FRAME_MS = 1000 / 60

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  life: number
  color: string
}

export function CursorTrail() {
  const ref = useRef<HTMLCanvasElement>(null)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context || reducedMotion) return

    let sparks: Spark[] = []
    let frame = 0
    let previous = 0
    let openDialog: Element | null = null

    const resize = () => {
      canvas.width = window.innerWidth * window.devicePixelRatio
      canvas.height = window.innerHeight * window.devicePixelRatio
      context.scale(window.devicePixelRatio, window.devicePixelRatio)
    }

    const draw = (now: number) => {
      const step = Math.min((now - previous) / FRAME_MS, 3)
      previous = now
      context.clearRect(0, 0, window.innerWidth, window.innerHeight)
      for (const spark of sparks) {
        spark.x += spark.vx * step
        spark.y += spark.vy * step
        spark.vy += 0.08 * step
        spark.life -= 0.02 * step
        context.globalAlpha = Math.max(spark.life, 0)
        context.fillStyle = spark.color
        context.beginPath()
        context.arc(spark.x, spark.y, spark.radius, 0, Math.PI * 2)
        context.fill()
      }
      sparks = sparks.filter(({ life }) => life > 0)
      frame = sparks.length ? requestAnimationFrame(draw) : 0
    }

    const emit = (event: PointerEvent, count: number, speed: number) => {
      // Modal dialogs join the top layer above the canvas, so re-add the canvas after them.
      const dialog = document.querySelector('dialog[open]')
      if (dialog !== openDialog) {
        openDialog = dialog
        canvas.hidePopover()
        canvas.showPopover()
      }
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2
        const velocity = Math.random() * speed
        sparks.push({
          x: event.clientX,
          y: event.clientY,
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          radius: 2 + Math.random() * 4,
          life: 1,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
        })
      }
      sparks = sparks.slice(-MAX_SPARKS)
      if (!frame) {
        previous = performance.now()
        frame = requestAnimationFrame(draw)
      }
    }
    const onMove = (event: PointerEvent) => emit(event, 2, 2)
    const onDown = (event: PointerEvent) => emit(event, 40, 8)

    resize()
    canvas.showPopover()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      cancelAnimationFrame(frame)
      canvas.hidePopover()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }, [reducedMotion])

  return <canvas ref={ref} popover="manual" className={styles.trail} aria-hidden="true" />
}
