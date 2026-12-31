import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
  afterEach(() => {
    vi.useRealTimers()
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

    // The draw runs without team names; it can be skipped.
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByText('Rood')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volgende' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Overslaan' }))

    // Teams can be named now; a team without a name gets its colour name.
    expect(screen.getByText('De teams zijn compleet!')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Naam van team 1' })).toHaveValue('')
    fireEvent.change(screen.getByRole('textbox', { name: 'Naam van team 3' }), {
      target: { value: 'De Vrienden' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Opnieuw husselen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Overslaan' }))
    fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))

    // Teams pick a pawn in team order; a taken pawn cannot be picked again.
    expect(screen.getByText('Team Rood, kies je pion')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volgende' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Oliebol' }))
    expect(screen.getByRole('button', { name: 'Oliebol' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Sneeuwpop' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ongedaan maken' }))
    expect(screen.getByText('Team Blauw, kies je pion')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Kerstbal' }))
    expect(screen.getByText('Team De Vrienden, kies je pion')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Vuurpijl' }))
    expect(screen.getByText('Iedereen heeft een pion!')).toBeInTheDocument()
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
    expect(teams.map((team: { pawn: string }) => team.pawn)).toEqual([
      'bauble',
      'rocket',
      'oliebol',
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

  it('deals one player per click and does not replay the draw when coming back', () => {
    vi.useFakeTimers()
    render(<SetupScreen onStart={vi.fn()} />)
    ;['Anna', 'Bas', 'Cor'].forEach(addPlayer)
    fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))
    fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))

    // Nothing happens without a click.
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByRole('button', { name: 'Overslaan' })).toBeInTheDocument()

    for (let i = 0; i < 3; i++) {
      const deal = screen.getByRole('button', { name: /^Deel .+ in$/ })
      fireEvent.click(deal)
      expect(deal).toBeDisabled()
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
      act(() => vi.advanceTimersByTime(10_000))
    }
    expect(screen.queryByRole('button', { name: 'Overslaan' })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Naam van team 1' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Volgende' }))
    fireEvent.click(screen.getByRole('button', { name: 'Terug' }))
    expect(screen.getByRole('button', { name: 'Opnieuw husselen' })).toBeInTheDocument()
  })
})
