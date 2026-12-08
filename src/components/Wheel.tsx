import { Howl } from 'howler'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '../i18n/useT'
import { pickSegment, segmentArcs, segmentAt, segmentPath, spinTarget } from '../lib/wheel'
import styles from './Wheel.module.css'

const COLORS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#8338ec', '#ff006e']
const SPIN_SECONDS = 4

export interface WheelSegment {
  id: string
  label: string
  color?: string
  weight: number
}

interface WheelProps {
  segments: WheelSegment[]
  disabled?: boolean
  onResult: (segment: WheelSegment) => void
}

export function Wheel({ segments: allSegments, disabled = false, onResult }: WheelProps) {
  const t = useT()
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const pendingIndex = useRef<number | null>(null)
  const previousRotation = useRef(0)
  const tickSound = useRef<Howl | null>(null)
  // Segments with weight 0 are switched off and not shown.
  const segments = useMemo(() => allSegments.filter((s) => s.weight > 0), [allSegments])
  const weights = useMemo(() => segments.map((s) => s.weight), [segments])
  const arcs = useMemo(() => segmentArcs(weights), [weights])

  useEffect(() => {
    const sound = new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/wheeltick.mp3`] })
    tickSound.current = sound
    return () => {
      sound.unload()
    }
  }, [])

  const spin = () => {
    const index = pickSegment(weights)
    pendingIndex.current = index
    previousRotation.current = rotation
    setSpinning(true)
    setRotation((current) => spinTarget(current, weights, index))
  }

  const playTick = () => {
    tickSound.current?.stop()
    tickSound.current?.play()
  }

  const handleSpinEnd = () => {
    if (pendingIndex.current === null) return
    const segment = segments[pendingIndex.current]
    pendingIndex.current = null
    setSpinning(false)
    onResult(segment)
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
            if (
              segmentAt(weights, previousRotation.current) !== segmentAt(weights, currentRotation)
            )
              playTick()
            previousRotation.current = currentRotation
          }}
          onAnimationComplete={handleSpinEnd}
        >
          <svg viewBox="-100 -100 200 200">
            {segments.map((segment, i) => (
              <g key={segment.id}>
                <path
                  d={segmentPath(arcs[i], 95)}
                  fill={segment.color ?? COLORS[i % COLORS.length]}
                  stroke="#fff"
                  strokeWidth={2}
                />
                <text
                  className={styles.label}
                  transform={`rotate(${(arcs[i].start + arcs[i].end) / 2}) translate(0 -62)`}
                >
                  {segment.label}
                </text>
              </g>
            ))}
            <circle r={12} fill="#fff" />
          </svg>
        </motion.div>
      </div>
      <button className="btn large" disabled={disabled || spinning} onClick={spin}>
        {t('wheel.spin')}
      </button>
    </div>
  )
}
