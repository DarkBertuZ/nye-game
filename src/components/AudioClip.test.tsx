import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const howl = vi.hoisted(() => ({
  play: vi.fn(),
  stop: vi.fn(),
  unload: vi.fn(),
  instances: [] as { onload: () => void; onloaderror: () => void }[],
}))

vi.mock('howler', () => ({
  Howl: class {
    constructor(options: { onload: () => void; onloaderror: () => void }) {
      howl.instances.push(options)
    }
    play = howl.play
    stop = howl.stop
    unload = howl.unload
  },
}))

import { AudioClip } from './AudioClip'

describe('AudioClip', () => {
  beforeEach(() => {
    howl.instances.length = 0
    vi.clearAllMocks()
  })

  it('plays only after the button is pressed and unloads on unmount', () => {
    const { unmount } = render(<AudioClip file="a.mp3" start={0} duration={15} />)
    act(() => howl.instances[0].onload())
    expect(howl.play).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '▶ Fragment afspelen' }))
    expect(howl.play).toHaveBeenCalledWith('clip')
    unmount()
    expect(howl.unload).toHaveBeenCalled()
  })

  it('ignores a late load error from an instance that was already unloaded', () => {
    const { rerender } = render(<AudioClip file="a.mp3" start={0} duration={15} />)
    rerender(<AudioClip file="b.mp3" start={0} duration={15} />)
    act(() => {
      howl.instances[1].onload()
      howl.instances[0].onloaderror()
    })
    expect(screen.getByRole('button', { name: '▶ Fragment afspelen' })).toBeEnabled()
  })
})
