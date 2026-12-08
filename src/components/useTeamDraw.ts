import { useEffect, useState } from 'react'
import { gameConfig } from '../config/game.config'
import { confettiBurst } from '../lib/confetti'
import { drawTimeline, type DealtPlayer } from '../lib/setup'
import { sfx } from '../lib/sfx'

const celebrate = () => {
  sfx.teamsFanfare()
  confettiBurst()
}

// Plays the team draw for `order`; a new order (re)starts it.
export function useTeamDraw(order: DealtPlayer[], teamCount: number) {
  const [state, setState] = useState({ order, dealt: 0, highlight: null as number | null })
  if (state.order !== order) setState({ order, dealt: 0, highlight: null })
  const [skipped, setSkipped] = useState<DealtPlayer[] | null>(null)

  useEffect(() => {
    if (order.length === 0 || skipped === order) return
    const { drawHopMs, drawSettleMs } = gameConfig.animation
    const frames = drawTimeline(order, teamCount, { hopMs: drawHopMs, settleMs: drawSettleMs })
    const timers = frames.map(({ at, dealt, highlight }) =>
      setTimeout(() => setState((current) => ({ ...current, dealt, highlight })), at),
    )
    timers.push(setTimeout(celebrate, frames[frames.length - 1].at))
    return () => timers.forEach(clearTimeout)
  }, [order, teamCount, skipped])

  const skip = () => {
    setSkipped(order)
    setState({ order, dealt: order.length, highlight: null })
    celebrate()
  }

  return {
    dealt: state.dealt,
    highlight: state.highlight,
    drawing: state.dealt < order.length,
    skip,
  }
}
