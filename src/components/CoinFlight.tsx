import { Howl } from 'howler'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { sfx } from '../lib/sfx'

const COINS = 8
const SIZE = 32

interface Point {
  x: number
  y: number
}

function centerOf(selector: string): Point | undefined {
  const rect = document.querySelector(selector)?.getBoundingClientRect()
  return rect && { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

export function Coin() {
  return (
    <svg viewBox="0 0 32 32" width={SIZE} height={SIZE} aria-hidden="true">
      <circle cx={16} cy={16} r={15} fill="#f4c430" stroke="#8a6508" strokeWidth={2} />
      <circle cx={16} cy={16} r={11} fill="none" stroke="#c99a14" strokeWidth={1.5} />
      <text
        x={16}
        y={22}
        textAnchor="middle"
        fontSize={17}
        fontWeight={700}
        fontStyle="italic"
        fill="#8a6508"
      >
        ƒ
      </text>
    </svg>
  )
}

interface CoinFlightProps {
  // CSS selector of where the coins start.
  from: string
  teamId: string
}

// Coins fly from `from` to the team's scoreboard entry, with a whoosh and clinking coins.
export function CoinFlight({ from: fromSelector, teamId }: CoinFlightProps) {
  const [route] = useState(() => {
    const from = centerOf(fromSelector)
    const to = centerOf(`[data-team-id="${teamId}"]`)
    return from && to && { from, to }
  })
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!route) return
    let clink: Howl | undefined
    // Deferred so StrictMode's mount-unmount-mount does not play it twice.
    const timer = setTimeout(() => {
      sfx.whoosh()
      clink = new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/coins.mp3`] })
      clink.play()
    }, 0)
    return () => {
      clearTimeout(timer)
      clink?.unload()
    }
  }, [route])

  if (!route || done) return null
  const { from, to } = route
  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1000 }}
    >
      {Array.from({ length: COINS }, (_, i) => {
        const angle = (i / COINS) * Math.PI * 2
        const burst = { x: from.x + Math.cos(angle) * 40, y: from.y - 60 + Math.sin(angle) * 25 }
        return (
          <motion.div
            key={i}
            style={{ position: 'absolute', left: -SIZE / 2, top: -SIZE / 2 }}
            initial={{ x: from.x, y: from.y, scale: 0.6, opacity: 0 }}
            animate={{
              x: [from.x, burst.x, to.x],
              y: [from.y, burst.y, to.y],
              scale: [0.6, 1.1, 0.7],
              opacity: [0, 1, 1],
            }}
            transition={{ duration: 0.7, delay: i * 0.05, times: [0, 0.3, 1], ease: 'easeInOut' }}
            onAnimationComplete={i === COINS - 1 ? () => setDone(true) : undefined}
          >
            <Coin />
          </motion.div>
        )
      })}
    </div>
  )
}
