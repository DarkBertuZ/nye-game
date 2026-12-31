import { Howl } from 'howler'
import { useEffect, useRef, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { confettiBurst, confettiCannons } from '../lib/confetti'
import { playerTimeline, type DealtPlayer } from '../lib/setup'

// Time for a drawn card to fly to its team.
export const DRAW_FLY_MS = 200
// Silence between the last player and the fanfare.
const FINALE_PAUSE_MS = 1200
// Start of the final chord in fanfare.mp3.
const FINAL_CHORD_MS = 5700
const ROLL_START_VOLUME = 0.25

const loadSound = (name: string) =>
  new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/${name}.mp3`] })

const loadSounds = () => ({
  tick: loadSound('wheeltick'),
  roll: loadSound('drumroll'),
  hit: loadSound('draw-hit'),
  fanfare: loadSound('fanfare'),
})

const cancelAll = (pending: (() => void)[]) => pending.splice(0).forEach((cancel) => cancel())

const initialState = (order: DealtPlayer[]) => ({
  order,
  dealt: 0,
  // Team under the spotlight.
  highlight: null as number | null,
  // Team that was just hit by its new player.
  impact: null as number | null,
  phase: 'idle' as 'idle' | 'rolling' | 'landing',
})

// Team draw for `order`, one player per `next()`; a new order restarts it.
export function useTeamDraw(order: DealtPlayer[], teamCount: number) {
  const [state, setState] = useState(() => initialState(order))
  if (state.order !== order) setState(initialState(order))
  // Cancels for everything still running: timers, sounds and confetti.
  const pending = useRef<(() => void)[]>([])
  const sounds = useRef<ReturnType<typeof loadSounds> | null>(null)

  useEffect(() => {
    const loaded = loadSounds()
    sounds.current = loaded
    return () => Object.values(loaded).forEach((sound) => sound.unload())
  }, [])

  // A new order (or leaving the screen) cancels a running draw.
  useEffect(() => {
    const running = pending.current
    return () => cancelAll(running)
  }, [order])

  const later = (at: number, run: () => void) => {
    const timer = window.setTimeout(run, at)
    pending.current.push(() => clearTimeout(timer))
  }

  const celebrate = () => {
    const fanfare = sounds.current?.fanfare
    fanfare?.play()
    pending.current.push(() => fanfare?.stop(), confettiCannons(8))
    later(FINAL_CHORD_MS, () => {
      for (const x of [0.2, 0.5, 0.8]) confettiBurst({ x, y: 0.6 }, 150)
    })
  }

  const next = () => {
    if (state.phase !== 'idle' || state.dealt >= order.length) return
    const { drawHopMs, drawRounds, drawSettleMs } = gameConfig.animation
    const { team } = order[state.dealt]
    const hops = playerTimeline(team, teamCount, { hopMs: drawHopMs, rounds: drawRounds })
    // Rest on the team as long as the slowest hop (4× the first) before placing the player.
    const placeAt = hops[hops.length - 1].at + drawHopMs * 4
    const impactAt = placeAt + DRAW_FLY_MS
    const last = state.dealt + 1 === order.length
    const roll = sounds.current?.roll
    roll?.volume(ROLL_START_VOLUME)
    roll?.play()
    roll?.fade(ROLL_START_VOLUME, 1, impactAt)
    pending.current.push(() => roll?.stop())
    setState((current) => ({ ...current, phase: 'rolling' }))
    hops.forEach(({ at, highlight }) =>
      later(at, () => {
        sounds.current?.tick.stop()
        sounds.current?.tick.play()
        setState((current) => ({ ...current, highlight }))
      }),
    )
    later(placeAt, () =>
      setState((current) => ({ ...current, dealt: current.dealt + 1, phase: 'landing' })),
    )
    later(impactAt, () => {
      roll?.stop()
      sounds.current?.hit.play()
      setState((current) => ({ ...current, impact: team }))
    })
    later(impactAt + (last ? FINALE_PAUSE_MS : drawSettleMs), () => {
      setState((current) => ({ ...current, highlight: null, impact: null, phase: 'idle' }))
      if (last) celebrate()
    })
  }

  const skip = () => {
    cancelAll(pending.current)
    setState({ ...initialState(order), dealt: order.length })
    celebrate()
  }

  return {
    dealt: state.dealt,
    highlight: state.highlight,
    impact: state.impact,
    drawing: state.dealt < order.length || state.phase !== 'idle',
    spinning: state.phase !== 'idle',
    // The drawn card is on its way or has just hit its team.
    landing: state.phase === 'landing',
    next,
    skip,
  }
}
