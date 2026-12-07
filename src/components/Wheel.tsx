import { Howl } from 'howler'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { segmentPath, spinTarget } from '../lib/wheel'
import styles from './Wheel.module.css'

const COLORS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#8338ec', '#ff006e']
const SPIN_SECONDS = 4

interface WheelProps {
  values: number[]
  disabled?: boolean
  onResult: (value: number) => void
}

export function Wheel({ values, disabled = false, onResult }: WheelProps) {
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const pendingIndex = useRef<number | null>(null)
  const previousRotation = useRef(0)
  const tickSound = useRef<Howl | null>(null)
  const segment = 360 / values.length

  useEffect(() => {
    const sound = new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/wheeltick.mp3`] })
    tickSound.current = sound
    return () => {
      sound.unload()
    }
  }, [])

  const spin = () => {
    const index = Math.floor(Math.random() * values.length)
    pendingIndex.current = index
    previousRotation.current = rotation
    setSpinning(true)
    setRotation((current) => spinTarget(current, index, values.length))
  }

  const playTick = () => {
    tickSound.current?.stop()
    tickSound.current?.play()
  }

  const handleSpinEnd = () => {
    if (pendingIndex.current === null) return
    const value = values[pendingIndex.current]
    pendingIndex.current = null
    setSpinning(false)
    onResult(value)
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.wheelArea}>
        <svg className={styles.pointer} viewBox="0 0 20 20">
          <polygon points="0,0 20,0 10,18" />
        </svg>
        <motion.div
          className={styles.wheel}
          animate={{ rotate: rotation }}
          transition={{ duration: SPIN_SECONDS, ease: [0.12, 0.8, 0.2, 1] }}
          onUpdate={(latest) => {
            const currentRotation = Number(latest.rotate)
            const previousBoundary = Math.floor(previousRotation.current / segment)
            const currentBoundary = Math.floor(currentRotation / segment)
            for (let boundary = previousBoundary; boundary < currentBoundary; boundary++) playTick()
            previousRotation.current = currentRotation
          }}
          onAnimationComplete={handleSpinEnd}
        >
          <svg viewBox="-100 -100 200 200">
            {values.map((value, i) => (
              <g key={i}>
                <path
                  d={segmentPath(i, values.length, 95)}
                  fill={COLORS[i % COLORS.length]}
                  stroke="#fff"
                  strokeWidth={2}
                />
                <text
                  className={styles.label}
                  transform={`rotate(${(i + 0.5) * segment}) translate(0 -62)`}
                >
                  {value}
                </text>
              </g>
            ))}
            <circle r={12} fill="#fff" />
          </svg>
        </motion.div>
      </div>
      <button className="btn large" disabled={disabled || spinning} onClick={spin}>
        Spin!
      </button>
    </div>
  )
}
