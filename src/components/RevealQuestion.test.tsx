import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RevealQuestion } from './RevealQuestion'

function setup() {
  const onAnswered = vi.fn()
  render(
    <RevealQuestion
      prompt="Welk merk is dit?"
      media={<div>media</div>}
      answer="Apple"
      teamName="Rood"
      onAnswered={onAnswered}
    />,
  )
  return onAnswered
}

describe('RevealQuestion', () => {
  it('hides the answer and the judging buttons until "Toon antwoord"', () => {
    setup()
    expect(screen.queryByText('Apple')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Goed' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Toon antwoord' }))
    expect(screen.getByText('Apple')).toBeInTheDocument()
  })

  it('reports the host judgement', () => {
    const onAnswered = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Toon antwoord' }))
    fireEvent.click(screen.getByRole('button', { name: 'Goed' }))
    expect(onAnswered).toHaveBeenLastCalledWith(true)
    fireEvent.click(screen.getByRole('button', { name: 'Fout' }))
    expect(onAnswered).toHaveBeenLastCalledWith(false)
  })
})
