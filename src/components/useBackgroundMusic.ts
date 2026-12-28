import { Howl } from 'howler'
import { useEffect, useEffectEvent, useRef } from 'react'
import { gameConfig } from '../config/game.config'
import { shuffle } from '../lib/random'
import { useGameStore } from '../store/gameStore'

const TRACKS = [1, 2, 3, 4, 5, 6].map(
  (n) => `${import.meta.env.BASE_URL}audio/soundeffects/bg${n}.mp3`,
)

// Plays the background songs in random order, endlessly, while `active`.
// `paused` holds the current song (e.g. while a music question is playing).
// Returns a function that skips to the next or previous song.
export function useBackgroundMusic(
  active: boolean,
  paused: boolean,
  santa = false,
  specialTrack = false,
) {
  const volume = useGameStore((state) => state.musicVolume ?? gameConfig.backgroundMusicVolume)
  const muted = useGameStore((state) => state.musicMuted)
  const current = useRef<Howl | null>(null)
  const special = useRef<Howl | null>(null)
  const skipSong = useRef<((step: 1 | -1) => void) | null>(null)
  const canPlay = useEffectEvent(() => !paused && !santa && !specialTrack)
  const getSound = useEffectEvent(() => ({ volume, mute: muted }))

  useEffect(() => {
    if (!active) return
    const playlist: string[] = []
    let index = -1
    const skip = (step: 1 | -1) => {
      current.current?.unload()
      index = Math.max(0, index + step)
      if (index === playlist.length) playlist.push(...shuffle(TRACKS))
      const howl = new Howl({
        src: [playlist[index]],
        // Streams the large files instead of decoding them up front.
        html5: true,
        ...getSound(),
        onend: () => {
          if (current.current === howl) skip(1)
        },
      })
      current.current = howl
      if (canPlay()) howl.play()
    }
    skipSong.current = skip
    skip(1)
    return () => {
      skipSong.current = null
      current.current?.unload()
      current.current = null
    }
  }, [active])

  useEffect(() => {
    if (!active || !specialTrack) return
    const sound = getSound()
    const howl = new Howl({
      src: [`${import.meta.env.BASE_URL}audio/soundeffects/30s-bg.mp3`],
      html5: true,
      loop: true,
      mute: sound.mute,
      volume: Math.min(1, sound.volume * 2),
    })
    special.current = howl
    howl.play()
    return () => {
      special.current = null
      howl.stop()
      howl.unload()
    }
  }, [active, specialTrack])

  useEffect(() => {
    current.current?.volume(volume)
    special.current?.volume(Math.min(1, volume * 2))
  }, [volume])

  useEffect(() => {
    current.current?.mute(muted)
    special.current?.mute(muted)
  }, [muted])

  useEffect(() => {
    const howl = current.current
    if (!howl) return
    if (paused || specialTrack) howl.pause()
    else if (santa) {
      const duration = 800
      howl.fade(getSound().volume, 0, duration)
      const timer = window.setTimeout(() => howl.pause(), duration)
      return () => {
        window.clearTimeout(timer)
        howl.volume(getSound().volume)
      }
    } else if (!howl.playing()) howl.play()
  }, [paused, active, santa, specialTrack])

  return (direction: 'next' | 'previous') => skipSong.current?.(direction === 'next' ? 1 : -1)
}
