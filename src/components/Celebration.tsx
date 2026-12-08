import { useEffect } from 'react'
import { confettiCannons } from '../lib/confetti'
import { sfx } from '../lib/sfx'

// Fanfare and confetti for the winner.
export function Celebration() {
  useEffect(() => {
    let stop: (() => void) | undefined
    // Deferred so StrictMode's mount-unmount-mount does not play it twice.
    const timer = setTimeout(() => {
      sfx.winFanfare()
      stop = confettiCannons()
    }, 0)
    return () => {
      clearTimeout(timer)
      stop?.()
    }
  }, [])
  return null
}
