import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const howl = vi.hoisted(() => ({
  play: vi.fn(),
  pause: vi.fn(),
  fade: vi.fn(),
  volume: vi.fn(),
  unload: vi.fn(),
  playing: vi.fn(() => true),
  instances: [] as { src: string[]; onend: () => void }[],
}))

vi.mock('howler', () => ({
  Howl: class {
    constructor(options: { src: string[]; onend: () => void }) {
      howl.instances.push(options)
    }
    play = howl.play
    pause = howl.pause
    fade = howl.fade
    volume = howl.volume
    unload = howl.unload
    playing = howl.playing
  },
}))

import { useBackgroundMusic } from './useBackgroundMusic'

describe('useBackgroundMusic', () => {
  beforeEach(() => {
    howl.instances.length = 0
    vi.clearAllMocks()
    howl.playing.mockReturnValue(true)
  })

  it('stays silent until active, then plays a song and starts another when it ends', () => {
    const { rerender } = renderHook(({ active }) => useBackgroundMusic(active, false), {
      initialProps: { active: false },
    })
    expect(howl.instances).toHaveLength(0)

    rerender({ active: true })
    expect(howl.instances).toHaveLength(1)
    expect(howl.instances[0].src[0]).toMatch(/audio\/soundeffects\/bg[1-6]\.mp3$/)

    howl.instances[0].onend()
    expect(howl.instances).toHaveLength(2)
    expect(howl.instances[1].src[0]).not.toBe(howl.instances[0].src[0])
  })

  it('fades for Santa and waits for other pauses before resuming', () => {
    vi.useFakeTimers()
    try {
      const { rerender } = renderHook(
        ({ paused, santa }) => useBackgroundMusic(true, paused, santa),
        {
          initialProps: { paused: false, santa: true },
        },
      )
      expect(howl.fade).toHaveBeenCalledWith(expect.any(Number), 0, 800)
      vi.advanceTimersByTime(800)
      expect(howl.pause).toHaveBeenCalled()
      howl.playing.mockReturnValue(false)
      howl.play.mockClear()
      rerender({ paused: true, santa: false })
      expect(howl.play).not.toHaveBeenCalled()
      rerender({ paused: false, santa: false })
      expect(howl.play).toHaveBeenCalledOnce()
      expect(howl.instances).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('holds the next song if the current one ends during the Santa fade', () => {
    const { rerender } = renderHook(({ santa }) => useBackgroundMusic(true, false, santa), {
      initialProps: { santa: false },
    })
    rerender({ santa: true })
    howl.play.mockClear()
    howl.instances[0].onend()
    expect(howl.play).not.toHaveBeenCalled()
    howl.playing.mockReturnValue(false)
    rerender({ santa: false })
    expect(howl.play).toHaveBeenCalledOnce()
  })

  it('pauses and resumes the current song', () => {
    const { rerender } = renderHook(({ paused }) => useBackgroundMusic(true, paused), {
      initialProps: { paused: false },
    })
    rerender({ paused: true })
    expect(howl.pause).toHaveBeenCalled()
    howl.playing.mockReturnValue(false)
    howl.play.mockClear()
    rerender({ paused: false })
    expect(howl.play).toHaveBeenCalled()
  })
})
