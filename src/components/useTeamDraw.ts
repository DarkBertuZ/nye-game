import { Howl } from 'howler'
import { useEffect, useRef, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { confettiBurst } from '../lib/confetti'
import { playerTimeline, type DealtPlayer } from '../lib/setup'
import { sfx } from '../lib/sfx'

const celebrate = () => {
  sfx.teamsFanfare()
  confettiBurst()
}

const clearAll = (timers: number[]) => timers.splice(0).forEach(clearTimeout)

// Team draw for `order`, one player per `next()`; a new order restarts it.
export function useTeamDraw(order: DealtPlayer[], teamCount: number) {
  const [state, setState] = useState({
    order,
    dealt: 0,
    highlight: null as number | null,
    spinning: false,
  })
  if (state.order !== order) setState({ order, dealt: 0, highlight: null, spinning: false })
  const timers = useRef<number[]>([])
  const tick = useRef<Howl | null>(null)

  useEffect(() => {
    const sound = new Howl({ src: [`${import.meta.env.BASE_URL}audio/soundeffects/wheeltick.mp3`] })
    tick.current = sound
    return () => {
      sound.unload()
    }
  }, [])

  // A new order (or leaving the screen) cancels a running draw.
  useEffect(() => {
    const pending = timers.current
    return () => clearAll(pending)
  }, [order])

  const next = () => {
    if (state.spinning || state.dealt >= order.length) return
    const { drawHopMs, drawRounds, drawSettleMs } = gameConfig.animation
    const { team } = order[state.dealt]
    const hops = playerTimeline(team, teamCount, { hopMs: drawHopMs, rounds: drawRounds })
    // Rest on the team as long as the slowest hop (4× the first) before placing the player.
    const placeAt = hops[hops.length - 1].at + drawHopMs * 4
    const last = state.dealt + 1 === order.length
    const later = (at: number, run: () => void) => {
      timers.current.push(window.setTimeout(run, at))
    }
    setState((current) => ({ ...current, spinning: true }))
    hops.forEach(({ at, highlight }) =>
      later(at, () => {
        tick.current?.stop()
        tick.current?.play()
        setState((current) => ({ ...current, highlight }))
      }),
    )
    later(placeAt, () => {
      sfx.land()
      setState((current) => ({ ...current, dealt: current.dealt + 1 }))
    })
    later(placeAt + drawSettleMs, () => {
      setState((current) => ({ ...current, highlight: null, spinning: false }))
      if (last) celebrate()
    })
  }

  const skip = () => {
    clearAll(timers.current)
    setState({ order, dealt: order.length, highlight: null, spinning: false })
    celebrate()
  }

  return {
    dealt: state.dealt,
    highlight: state.highlight,
    drawing: state.dealt < order.length,
    spinning: state.spinning,
    next,
    skip,
  }
}
