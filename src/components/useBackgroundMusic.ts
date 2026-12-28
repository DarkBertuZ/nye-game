import { Howl } from 'howler'
import { useEffect, useEffectEvent, useRef } from 'react'
import { gameConfig } from '../config/game.config'
import { shuffle } from '../lib/random'

const TRACKS = [1, 2, 3, 4, 5, 6].map(
  (n) => `${import.meta.env.BASE_URL}audio/soundeffects/bg${n}.mp3`,
)

// Plays the background songs in random order, endlessly, while `active`.
// `paused` holds the current song (e.g. while a music question is playing).
export function useBackgroundMusic(
  active: boolean,
  paused: boolean,
  santa = false,
  specialTrack = false,
) {
  const current = useRef<Howl | null>(null)
  const canPlay = useEffectEvent(() => !paused && !santa && !specialTrack)

  useEffect(() => {
    if (!active) return
    let stopped = false
    let queue: string[] = []
    const playNext = () => {
      if (stopped) return
      if (queue.length === 0) queue = shuffle(TRACKS)
      const howl = new Howl({
        src: [queue.pop() as string],
        // Streams the large files instead of decoding them up front.
        html5: true,
        volume: gameConfig.backgroundMusicVolume,
        onend: () => {
          howl.unload()
          playNext()
        },
      })
      current.current = howl
      if (canPlay()) howl.play()
    }
    playNext()
    return () => {
      stopped = true
      current.current?.unload()
      current.current = null
    }
  }, [active])

  useEffect(() => {
    if (!active || !specialTrack) return
    const howl = new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/30s-bg.mp3`],
      html5: true,
      loop: true,
      volume: Math.min(1, gameConfig.backgroundMusicVolume * 2),
    })
    howl.play()
    return () => {
      howl.stop()
      howl.unload()
    }
  }, [active, specialTrack])

  useEffect(() => {
    const howl = current.current
    if (!howl) return
    if (paused || specialTrack) howl.pause()
    else if (santa) {
      const duration = 800
      howl.fade(gameConfig.backgroundMusicVolume, 0, duration)
      const timer = window.setTimeout(() => howl.pause(), duration)
      return () => {
        window.clearTimeout(timer)
        howl.volume(gameConfig.backgroundMusicVolume)
      }
    } else if (!howl.playing()) howl.play()
  }, [paused, active, santa, specialTrack])
}
