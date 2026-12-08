import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from '../store/gameStore'
import { SetupScreen } from './SetupScreen'

// The real wheel spins for seconds; this one lands on the second segment at once.
vi.mock('./Wheel', () => ({
  Wheel: ({
    segments,
    disabled,
    onResult,
  }: {
    segments: { id: string }[]
    disabled?: boolean
    onResult: (segment: { id: string }) => void
  }) => (
    <button disabled={disabled} onClick={() => onResult(segments[1])}>
      Draai!
    </button>
  ),
}))

const addPlayer = (name: string) => {
  const input = screen.getByRole('textbox', { name: 'Naam van speler' })
  fireEvent.change(input, { target: { value: name } })
  fireEvent.keyDown(input, { key: 'Enter' })
}

describe('SetupScreen', () => {
  beforeEach(() => {
    useGameStore.getState().setLanguage('nl')
  })

  it('needs at least two players', () => {
    render(<SetupScreen onStart={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Volgende' })).toBeDisabled()
    addPlayer('Anna')
    expect(screen.getByRole('button', { name: 'Volgende' })).toBeDisabled()
    addPlayer('anna') // duplicate (case-insensitive) is ignored
    addPlayer('   ') // blank is ignored
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    addPlayer('Bas')
    expect(screen.getByRole('button', { name: 'Volgende' })).toBeEnabled()
  })

  it('removes a player', () => {
    render(<SetupScreen onStart={vi.fn()} />)
    addPlayer('Anna')
    addPlayer('Bas')
    fireEvent.click(screen.getByRole('button', { name: 'Verwijder Anna' }))
    expect(screen.queryByText('Anna')).not.toBeInTheDocument()
    expect(screen.getByText('Bas')).toBeInTheDocument()
  })

  it('runs the whole flow: players, team count, names, starter, start', () => {
    const onStart = vi.fn()
    render(<SetupScreen onStart={onStart} />)
    ;['Anna', 'Bas', 'Cor', 'Dirk'].forEach(addPlayer)
    fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))

    // Default is half of the players.
    expect(screen.getByText('Met hoeveel teams?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: '5' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '3' }))
    fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))

    // Team names are prefilled with the colour names and can be edited.
    expect(screen.getByRole('textbox', { name: 'Naam van team 1' })).toHaveValue('Rood')
    expect(screen.getByRole('textbox', { name: 'Naam van team 3' })).toHaveValue('Groen')
    fireEvent.change(screen.getByRole('textbox', { name: 'Naam van team 3' }), {
      target: { value: 'De Vrienden' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Opnieuw husselen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))

    expect(screen.getByRole('button', { name: 'Start het spel' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Draai!' }))
    expect(screen.getByText('Team Blauw begint!')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start het spel' }))

    expect(onStart).toHaveBeenCalledTimes(1)
    const { teams } = onStart.mock.calls[0][0]
    // Blauw won the wheel, so it is first; the others follow in the original order.
    expect(teams.map((team: { name: string }) => team.name)).toEqual([
      'Blauw',
      'De Vrienden',
      'Rood',
    ])
    expect(teams.map((team: { color: string }) => team.color)).toEqual([
      '#4cc9f0',
      '#80ed99',
      '#e63946',
    ])
    const sizes = teams.map((team: { players: string[] }) => team.players.length)
    expect(sizes.sort()).toEqual([1, 1, 2])
    expect(teams.flatMap((team: { players: string[] }) => team.players).sort()).toEqual([
      'Anna',
      'Bas',
      'Cor',
      'Dirk',
    ])
  })

  it('translates the screen', () => {
    useGameStore.getState().setLanguage('en')
    render(<SetupScreen onStart={vi.fn()} />)
    expect(screen.getByText("Who's playing?")).toBeInTheDocument()
  })
})
