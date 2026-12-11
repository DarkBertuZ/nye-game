import { act, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { BankruptEater } from './BankruptEater'

afterEach(() => {
  vi.useRealTimers()
})

it('shows coins during the eating animation and removes them when unmounted', () => {
  vi.useFakeTimers()
  render(
    <div data-team-id="team-1">
      <span data-team-money>ƒ500</span>
    </div>,
  )
  const { container, unmount } = render(
    <BankruptEater teamId="team-1" money={500} onMoney={vi.fn()} />,
  )

  expect(container.querySelectorAll('svg')).toHaveLength(0)
  act(() => vi.advanceTimersByTime(3000))
  expect(container.querySelectorAll('svg').length).toBeGreaterThan(0)

  unmount()
  expect(container.querySelectorAll('svg')).toHaveLength(0)
})
