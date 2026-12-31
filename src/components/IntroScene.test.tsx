import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { sfx } from '../lib/sfx'
import { IntroScene } from './IntroScene'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('bangs once per word, announces the start and then finishes', () => {
  vi.useFakeTimers()
  const bang = vi.fn()
  vi.spyOn(sfx, 'preloadImpact').mockReturnValue({ play: bang } as never)
  vi.spyOn(sfx, 'boom').mockImplementation(() => {})
  const start = vi.spyOn(sfx, 'start').mockImplementation(() => {})
  const onDone = vi.fn()
  render(<IntroScene onDone={onDone} />)
  expect(screen.getByRole('alert')).toHaveTextContent('DITISDENIEUWJAARSQUIZ.')

  act(() => vi.advanceTimersByTime(6399))
  expect(bang).toHaveBeenCalledTimes(5)
  expect(screen.queryByText('Het spel start nu!')).not.toBeInTheDocument()

  act(() => vi.advanceTimersByTime(1))
  expect(screen.getByText('Het spel start nu!')).toBeInTheDocument()
  expect(start).toHaveBeenCalledTimes(1)
  expect(onDone).not.toHaveBeenCalled()

  act(() => vi.advanceTimersByTime(3500))
  expect(onDone).toHaveBeenCalledTimes(1)
})
