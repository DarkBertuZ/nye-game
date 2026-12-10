import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const howl = vi.hoisted(() => ({
  play: vi.fn(),
  pause: vi.fn(),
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
    unload = howl.unload
    playing = howl.playing
  },
}))

import { useBackgroundMusic } from './useBackgroundMusic'

describe('useBackgroundMusic', () => {
  beforeEach(() => {
    howl.instances.length = 0
    vi.clearAllMocks()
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
