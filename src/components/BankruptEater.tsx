import { Howl } from 'howler'
import { animate, motion, useReducedMotion } from 'motion/react'
import { useEffect, useEffectEvent, useState } from 'react'
import { useT } from '../i18n/useT'
import { sfx } from '../lib/sfx'
import { Coin } from './CoinFlight'

const IMAGE_RATIO = 920 / 1000
// Where the jaw starts, as a fraction of the image height (through the open mouth).
const JAW_SPLIT = 0.6
// The face and the banner stay mid-screen this long before the eating starts.
const REVEAL_SECONDS = 3
// Eating phase: fly to the team, chew, shrink away.
const MOVE_SECONDS = 0.8
const CHEW_SECONDS = 2.4
const EXIT_SECONDS = 0.4
const TOTAL_SECONDS = MOVE_SECONDS + CHEW_SECONDS + EXIT_SECONDS
// Seconds after the eating phase starts that the face sits at the team.
const EAT_START = MOVE_SECONDS
const EAT_END = MOVE_SECONDS + CHEW_SECONDS
// One jaw swing takes this long; the mouth is shut at the end of every second swing.
const JAW_SWING = 0.22

function centerOf(selector: string) {
  const rect = document.querySelector(selector)?.getBoundingClientRect()
  return rect && { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

interface BankruptEaterProps {
  teamId: string
  // The team's money before bankruptcy; counted down to 0 while the face eats.
  money: number
  onMoney: (amount: number | undefined) => void
  onDone?: () => void
}

// A big face pops up mid-screen with a banner, then moves to the bankrupt team and "eats" its money.
export function BankruptEater({ teamId, money, onMoney, onDone }: BankruptEaterProps) {
  const t = useT()
  const reducedMotion = useReducedMotion()
  const [route] = useState(() => {
    const to = centerOf(`[data-team-id="${teamId}"]`)
    const coins = centerOf(`[data-team-id="${teamId}"] [data-team-money]`)
    return (
      to && {
        from: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
        to,
        coins,
        height: window.innerHeight * 0.45,
      }
    )
  })
  const [eating, setEating] = useState(false)
  const [done, setDone] = useState(false)
  const finish = useEffectEvent(() => onDone?.())
  useEffect(() => {
    if (!route || done) finish()
  }, [route, done])

  useEffect(() => {
    if (!route) {
      onMoney(undefined)
      return
    }
    sfx.boom()
    const timer = setTimeout(() => setEating(true), REVEAL_SECONDS * 1000)
    return () => clearTimeout(timer)
  }, [route, onMoney])

  useEffect(() => {
    if (!route || !eating) return
    const count = animate(money, 0, {
      delay: EAT_START,
      duration: EAT_END - EAT_START,
      ease: 'linear',
      onUpdate: (value) => onMoney(Math.round(value)),
      onComplete: () => onMoney(undefined),
    })
    const chomp = new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/chomp.mp3`] })
    const chomps: ReturnType<typeof setTimeout>[] = []
    for (let at = JAW_SWING; at < EAT_END; at += JAW_SWING * 2) {
      chomps.push(setTimeout(() => chomp.play(), at * 1000))
    }
    return () => {
      count.stop()
      chomps.forEach(clearTimeout)
      chomp.unload()
      onMoney(undefined)
    }
  }, [route, eating, money, onMoney])

  if (!route || done) return null

  const { from, to, height, coins } = route
  const width = height * IMAGE_RATIO
  const src = `${import.meta.env.BASE_URL}img/bankroet.png`
  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1000 }}
    >
      <motion.div
        style={{ position: 'absolute', left: -width / 2, top: -height / 2, width, height }}
        initial={{ x: from.x, y: from.y, scale: 0 }}
        animate={
          eating
            ? {
                x: [from.x, to.x, to.x, to.x],
                y: [from.y, to.y, to.y, to.y],
                scale: [1, 0.6, 0.6, 0],
                rotate: [0, 0, -4, 4, -4, 4, 0],
              }
            : { x: from.x, y: from.y, scale: 1 }
        }
        transition={
          eating
            ? {
                duration: TOTAL_SECONDS,
                times: [0, EAT_START / TOTAL_SECONDS, EAT_END / TOTAL_SECONDS, 1],
                ease: 'easeInOut',
                rotate: {
                  duration: TOTAL_SECONDS,
                  times: [0, EAT_START / TOTAL_SECONDS, 0.4, 0.55, 0.7, 0.85, 1],
                },
              }
            : { duration: 0.4, ease: 'easeOut' }
        }
        onAnimationComplete={() => eating && setDone(true)}
      >
        <img
          src={src}
          alt=""
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
          }}
        />
        <motion.img
          src={src}
          alt=""
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            clipPath: `inset(${JAW_SPLIT * 100}% 0 0 0)`,
          }}
          animate={{ y: eating ? ['0%', '-7%'] : '0%' }}
          transition={
            eating
              ? { duration: JAW_SWING, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }
              : { duration: 0 }
          }
        />
      </motion.div>
      {eating &&
        !reducedMotion &&
        coins &&
        Array.from({ length: 8 }, (_, i) => (
          <motion.div
            key={i}
            style={{ position: 'absolute', left: coins.x - 16, top: coins.y - 16 }}
            initial={{ x: 0, y: 0, scale: 0.5, opacity: 0 }}
            animate={{
              x: [0, (i % 2 === 0 ? -1 : 1) * (35 + i * 7)],
              y: [0, -55 - (i % 3) * 12, 10],
              rotate: [0, (i % 2 === 0 ? -1 : 1) * 180],
              scale: [0.5, 1, 0.7],
              opacity: [0, 1, 0],
            }}
            transition={{ duration: 0.7, delay: EAT_START + i * 0.2, ease: 'easeOut' }}
          >
            <Coin />
          </motion.div>
        ))}
      <motion.div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 'min(12vw, 20vh)',
          fontWeight: 900,
          color: '#000',
          textShadow: '0 0 0.15em #fff, 0 0 0.3em #fff',
          whiteSpace: 'nowrap',
        }}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={eating ? { opacity: 0 } : { opacity: 1, scale: 1 }}
        transition={eating ? { duration: 0.3 } : { delay: 0.4, type: 'spring', bounce: 0.5 }}
      >
        {t('wheel.bankruptBanner')}
      </motion.div>
    </div>
  )
}
