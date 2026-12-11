import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { questions } from './data/questions'
import { useGameStore } from './store/gameStore'

const teamSetup = (count: number) => ({
  teams: ['Rood', 'Blauw', 'Groen'].slice(0, count).map((name, i) => ({
    name,
    color: ['#e63946', '#4cc9f0', '#80ed99'][i],
    pawn: (['snowman', 'rocket', 'clock'] as const)[i],
    players: [`Speler ${i + 1}`],
  })),
})

describe('App', () => {
  beforeEach(() => {
    useGameStore.getState().resetGame()
  })

  it('shows the setup screen first and the game once it is started', () => {
    render(<App />)
    expect(screen.getByText('Wie doen er mee?')).toBeInTheDocument()

    act(() => useGameStore.getState().startGame(teamSetup(3)))

    expect(screen.getByRole('listitem', { current: true })).toHaveTextContent('Rood')
    expect(screen.getByRole('group', { name: 'Spelers: Speler 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dobbel!' })).toBeEnabled()
  })

  it('plays a turn: roll, answer a question, spin the wheel, end the turn', async () => {
    render(<App />)
    act(() => useGameStore.getState().startGame(teamSetup(2)))
    // Make every tile a question tile so any roll asks a question.
    act(() => {
      useGameStore.setState({
        board: useGameStore
          .getState()
          .board.map((tile, i) => (i === 0 ? tile : { index: i, type: 'trivia-sport' })),
      })
    })

    fireEvent.click(screen.getByRole('button', { name: 'Dobbel!' }))
    expect(useGameStore.getState().turn.step).toBe('rolling')

    // The Die animation ends the roll and the question card shows up.
    expect(
      await screen.findByText('Vraag voor team Rood', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(useGameStore.getState().turn.step).toBe('question')
    expect(useGameStore.getState().teams[0].position).toBeGreaterThan(0)

    const question = questions.find((q) => q.id === useGameStore.getState().turn.questionId)
    expect(question).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: question!.choices[0] }))
    fireEvent.click(screen.getByRole('button', { name: 'Verder' }))
    expect(['positiveWheel', 'negativeWheel']).toContain(useGameStore.getState().turn.step)
    expect(screen.getByRole('button', { name: 'Draai!' })).toBeInTheDocument()

    act(() => useGameStore.getState().applyWheelSegment('nothing'))
    await waitFor(() => expect(useGameStore.getState().turn.step).toBe('postTile'))
    fireEvent.click(screen.getByRole('button', { name: 'Beëindig beurt' }))

    expect(screen.getByRole('listitem', { current: true })).toHaveTextContent('Blauw')
    expect(screen.getByRole('button', { name: 'Dobbel!' })).toBeInTheDocument()
  })

  it('buys and equips a cosmetic, reports the cost, and removes it for free', () => {
    const { container } = render(<App />)
    act(() => useGameStore.getState().startGame(teamSetup(2)))
    expect(screen.queryByText('+ƒ500')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Shop' }))
    const shop = within(screen.getByRole('dialog', { name: 'Shop van team Rood' }))
    expect(shop.getByRole('button', { name: 'Koop ƒ2000: Gouden pion' })).toBeDisabled()
    fireEvent.click(shop.getByRole('button', { name: 'Koop ƒ300: Zonnebril' }))
    expect(shop.getByText('ƒ200')).toBeInTheDocument()
    expect(shop.getByText('−ƒ300')).toBeInTheDocument()
    expect(container.querySelector('main > div [data-cosmetic="sunglasses"]')).not.toBeNull()
    fireEvent.click(shop.getByRole('button', { name: 'Afzetten: Zonnebril' }))
    expect(shop.getByRole('button', { name: 'Aandoen: Zonnebril' })).toBeEnabled()
    expect(shop.getByText('ƒ200')).toBeInTheDocument()
    fireEvent.click(shop.getByRole('button', { name: 'Klaar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('−ƒ300')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Shop' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the actual amount lost to Bankcorrupt and no feedback for a zero change', () => {
    render(<App />)
    act(() => useGameStore.getState().startGame(teamSetup(2)))
    act(() => useGameStore.getState().addMoney('team-1', 1000))
    expect(screen.getByText('+ƒ1000')).toBeInTheDocument()
    act(() => {
      useGameStore.setState({ turn: { step: 'negativeWheel' } })
      useGameStore.getState().applyWheelSegment('bankrupt')
      useGameStore.getState().addMoney('team-1', -1000)
    })
    expect(screen.getByText('−ƒ1500')).toBeInTheDocument()
    expect(screen.queryByText('−ƒ0')).not.toBeInTheDocument()
  })

  it('shows the winner when a team reaches the finish', () => {
    render(<App />)
    act(() => useGameStore.getState().startGame(teamSetup(2)))
    act(() => {
      const { teams, board } = useGameStore.getState()
      useGameStore.setState({
        phase: 'finished',
        teams: teams.map((team, i) => (i === 1 ? { ...team, position: board.length - 1 } : team)),
      })
    })

    expect(screen.getByText('Team Blauw wint!')).toBeInTheDocument()
  })

  it('starts a new game by clicking the logo, after confirming', () => {
    render(<App />)
    expect(screen.queryByRole('button', { name: 'Nieuw spel' })).not.toBeInTheDocument()
    act(() => useGameStore.getState().startGame(teamSetup(2)))

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false)
    fireEvent.click(screen.getByRole('button', { name: 'Nieuw spel' }))
    expect(useGameStore.getState().phase).toBe('playing')

    confirm.mockReturnValueOnce(true)
    fireEvent.click(screen.getByRole('button', { name: 'Nieuw spel' }))
    expect(useGameStore.getState().phase).toBe('setup')
    confirm.mockRestore()
  })

  it('only lets the die be clicked before the roll', () => {
    render(<App />)
    act(() => useGameStore.getState().startGame(teamSetup(2)))
    fireEvent.click(screen.getByRole('button', { name: 'Dobbel!' }))
    expect(useGameStore.getState().turn.step).toBe('rolling')
    expect(screen.queryByRole('button', { name: 'Dobbel!' })).not.toBeInTheDocument()
  })
})
