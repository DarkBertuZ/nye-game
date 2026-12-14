import { Howl } from 'howler'
import { useEffect, useRef } from 'react'
import { gameConfig } from '../config/game.config'
import { shuffle } from '../lib/random'

const TRACKS = [1, 2, 3, 4, 5, 6].map(
  (n) => `${import.meta.env.BASE_URL}audio/soundeffects/bg${n}.mp3`,
)

// Plays the background songs in random order, endlessly, while `active`.
// `paused` holds the current song (e.g. while a music question is playing).
export function useBackgroundMusic(active: boolean, paused: boolean) {
  const current = useRef<Howl | null>(null)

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
      howl.play()
    }
    playNext()
    return () => {
      stopped = true
      current.current?.unload()
      current.current = null
    }
  }, [active])

  useEffect(() => {
    const howl = current.current
    if (!howl) return
    if (paused) howl.pause()
    else if (!howl.playing()) howl.play()
  }, [paused, active])

}
