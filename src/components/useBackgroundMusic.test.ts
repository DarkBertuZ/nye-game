import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const howl = vi.hoisted(() => ({
  play: vi.fn(),
  pause: vi.fn(),
  stop: vi.fn(),
  fade: vi.fn(),
  volume: vi.fn(),
  mute: vi.fn(),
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
    stop = howl.stop
    fade = howl.fade
    volume = howl.volume
    mute = howl.mute
    unload = howl.unload
    playing = howl.playing
  },
}))

import { useGameStore } from '../store/gameStore'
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

  it('skips to the next and previous song', () => {
    const { result } = renderHook(() => useBackgroundMusic(true, false))
    result.current('next')
    result.current('previous')
    result.current('previous')
    const [first, second, third, fourth] = howl.instances.map(({ src }) => src[0])
    expect(second).not.toBe(first)
    expect(third).toBe(first)
    expect(fourth).toBe(first)
    expect(howl.unload).toHaveBeenCalledTimes(3)
  })

  it('does not start a skipped song while paused', () => {
    const { result } = renderHook(() => useBackgroundMusic(true, true))
    result.current('next')
    expect(howl.instances).toHaveLength(2)
    expect(howl.play).not.toHaveBeenCalled()
  })

  it('applies volume and mute to the current song', () => {
    renderHook(() => useBackgroundMusic(true, false))
    act(() => useGameStore.setState({ musicVolume: 0.5, musicMuted: true }))
    expect(howl.volume).toHaveBeenLastCalledWith(0.5)
    expect(howl.mute).toHaveBeenLastCalledWith(true)
    act(() => useGameStore.setState({ musicVolume: undefined, musicMuted: false }))
  })

  it('keeps playlist skips silent and applies sound controls during the timed loop', () => {
    const { result, rerender } = renderHook(
      ({ specialTrack }) => useBackgroundMusic(true, false, false, specialTrack),
      { initialProps: { specialTrack: true } },
    )
    expect(howl.instances[1].src[0]).toMatch(/audio\/soundeffects\/30s-bg\.mp3$/)
    result.current('next')
    expect(howl.play).toHaveBeenCalledOnce()

    act(() => useGameStore.setState({ musicVolume: 0.4, musicMuted: true }))
    expect(howl.volume).toHaveBeenLastCalledWith(0.8)
    expect(howl.mute).toHaveBeenLastCalledWith(true)
    act(() => useGameStore.setState({ musicVolume: undefined, musicMuted: false }))

    howl.playing.mockReturnValue(false)
    rerender({ specialTrack: false })
    expect(howl.stop).toHaveBeenCalledOnce()
    expect(howl.play).toHaveBeenCalledTimes(2)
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
