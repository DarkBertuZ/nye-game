import { Howl } from 'howler'
import { motion, MotionGlobalConfig, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useT } from '../i18n/useT'
import {
  labelFontSize,
  pickSegment,
  radialLabelFits,
  segmentArcs,
  segmentAt,
  segmentPath,
  spinTarget,
} from '../lib/wheel'
import styles from './Wheel.module.css'

const COLORS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#8338ec', '#ff006e']
const SPIN_SECONDS = 4
// In wheel units (radius 100): fills a wedge from the hub to the rim.
const IMAGE_SIZE = 66

export interface WheelSegment {
  id: string
  label: string
  labelLines?: string[]
  color?: string
  // Shown on the wedge instead of the label.
  image?: string
  imageSize?: number
  imageY?: number
  weight: number
}

interface WheelProps {
  segments: WheelSegment[]
  disabled?: boolean
  sidebar?: boolean
  large?: boolean
  resolved?: boolean
  onResult: (segment: WheelSegment) => void
}

export function Wheel({
  segments: allSegments,
  disabled = false,
  sidebar = false,
  large = false,
  resolved = false,
  onResult,
}: WheelProps) {
  const t = useT()
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const pendingIndex = useRef<number | null>(null)
  const previousRotation = useRef(0)
  const tickSound = useRef<Howl | null>(null)
  const resultTimer = useRef<number | undefined>(undefined)
  const reducedMotion = useReducedMotion()
  const area = useRef<HTMLButtonElement>(null)
  // Segments with weight 0 are switched off and not shown.
  const segments = useMemo(() => allSegments.filter((s) => s.weight > 0), [allSegments])
  const weights = useMemo(() => segments.map((s) => s.weight), [segments])
  const arcs = useMemo(() => segmentArcs(weights), [weights])
  const [labels, setLabels] = useState<{ text: string; size: number; lines?: string[] }[]>([])

  useLayoutEffect(() => {
    const element = area.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const context = document.createElement('canvas').getContext('2d')
    if (!context) return
    const fit = () => {
      const width = element.clientWidth
      if (!width) return
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const unitsPerRem = (200 * rem) / width
      context.font = `800 100px ${getComputedStyle(element).fontFamily}`
      const measure = (text: string) => {
        const metrics = context.measureText(text)
        return {
          width:
            Math.max(
              metrics.width,
              metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight,
            ) / 100,
          height: (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent) / 100,
        }
      }
      setLabels(
        segments.map(({ label, labelLines }, index) => {
          const arc = arcs[index]
          const lineBounds = labelLines?.map(measure)
          const bounds = lineBounds
            ? {
                width: Math.max(...lineBounds.map(({ width }) => width)),
                height: lineBounds.reduce((total, { height }) => total + height, 0),
              }
            : measure(label)
          const size = labelFontSize(
            arc,
            bounds.width,
            bounds.height,
            1.75 * unitsPerRem,
            unitsPerRem,
          )
          const fits = (metrics: typeof bounds) =>
            radialLabelFits(arc, metrics.width * size, metrics.height * size)
          if (fits(bounds)) return { text: label, size, ...(labelLines ? { lines: labelLines } : {}) }
          const characters = Array.from(label)
          while (characters.length) {
            characters.pop()
            const text = `${characters.join('').trimEnd()}…`
            if (fits(measure(text))) return { text, size }
          }
          return { text: '', size }
        }),
      )
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [arcs, segments])

  useEffect(() => {
    const sound = new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/${large ? 'guitar' : 'wheeltick'}.mp3`],
    })
    tickSound.current = sound
    return () => {
      sound.unload()
      window.clearTimeout(resultTimer.current)
    }
  }, [large])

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
    const finish = () => {
      setSpinning(false)
      onResult(segment)
    }
    if (sidebar && !reducedMotion && !MotionGlobalConfig.skipAnimations) {
      resultTimer.current = window.setTimeout(finish, 1000)
    } else {
      finish()
    }
  }

  if (resolved && !rotation) return null

  const canSpin = !resolved && !disabled && !spinning

  return (
    <div
      className={`${styles.wrapper} ${sidebar ? styles.sidebar : ''} ${large ? styles.large : ''}`}
    >
      <div className={styles.wheelSpace}>
        <button
          type="button"
          className={`${styles.wheelArea} ${canSpin ? 'beckon' : ''}`}
          ref={area}
          disabled={!canSpin}
          aria-label={t('wheel.spin')}
          onClick={spin}
        >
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
              <circle className={styles.outerRim} r={98.5} />
              <circle className={styles.innerRim} r={96.6} />
              {segments.map((segment, i) => (
                <path
                  key={segment.id}
                  d={segmentPath(arcs[i], 95)}
                  fill={segment.color ?? COLORS[i % COLORS.length]}
                  stroke="#fff"
                  strokeWidth={2}
                />
              ))}
              {arcs.map((arc, i) => {
                const angle = (arc.start * Math.PI) / 180
                const x = 95 * Math.sin(angle)
                const y = -95 * Math.cos(angle)
                return (
                  <g
                    key={`bulb-${segments[i].id}`}
                    className={styles.bulb}
                    style={{ animationDelay: `${i * 90}ms` }}
                  >
                    <circle cx={x} cy={y} r={5.2} />
                    <circle className={styles.bulbShine} cx={x - 1.5} cy={y - 1.7} r={1.5} />
                  </g>
                )
              })}
              {segments.map((segment, i) => {
                const mid = (arcs[i].start + arcs[i].end) / 2
                const left = mid > 180
                const labelLines = labels[i]?.lines
                if (segment.image) {
                  const size = segment.imageSize ?? IMAGE_SIZE
                  return (
                    <g key={segment.id} transform={`rotate(${mid})`}>
                      <title>{segment.label}</title>
                      <image
                        href={segment.image}
                        x={-size / 2}
                        y={segment.imageY ?? -90}
                        width={size}
                        height={size}
                      />
                    </g>
                  )
                }
                return (
                  <g key={segment.id}>
                    <title>{segment.label}</title>
                    <text
                      className={styles.label}
                      fontSize={(labels[i]?.size ?? 22) * (labelLines ? 0.9 : 1)}
                      textAnchor={left ? 'start' : 'end'}
                      transform={`rotate(${left ? mid + 90 : mid - 90}) translate(${left ? -90 : 90} 0)`}
                      aria-hidden="true"
                    >
                      {labelLines ? (
                        labelLines.map((line, lineIndex) => (
                          <tspan
                            key={`${segment.id}-${lineIndex}`}
                            x={0}
                            dy={lineIndex === 0 ? '-0.5em' : '1em'}
                          >
                            {line}
                          </tspan>
                        ))
                      ) : (
                        labels[i]?.text ?? segment.label
                      )}
                    </text>
                  </g>
                )
              })}
              <circle className={styles.hub} r={14} />
              <circle className={styles.hubShine} r={5} />
            </svg>
          </motion.div>
        </button>
      </div>
    </div>
  )
}
