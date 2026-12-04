import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('starts a game after picking the number of teams', () => {
    render(<App />)
    expect(screen.getByText('How many teams?')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '3' }))

    expect(screen.getByText("Team Red's turn")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Spin!' })).toBeEnabled()
  })
})
