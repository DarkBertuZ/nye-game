import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { gameConfig } from './config/game.config'
import { questions } from './data/questions'
import { sfx } from './lib/sfx'
import { useGameStore } from './store/gameStore'

const teamSetup = (count: number) => ({
  teams: ['Rood', 'Blauw', 'Groen'].slice(0, count).map((name, i) => ({
    name,
    color: ['#e63946', '#4cc9f0', '#80ed99'][i],
    pawn: (['snowman', 'rocket', 'clock'] as const)[i],
    players: [`Speler ${i + 1}`],
  })),
})

// Keeps the configured ribbons out of the way of the turns played here.
gameConfig.board.ribbonAfterTiles = []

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

  it.each([
    { day: new Date(2026, 11, 31, 23, 59, 59), visible: false },
    { day: new Date(2027, 0, 1, 23, 59, 59), visible: true },
  ])('updates board fireworks at local midnight after $day', ({ day, visible }) => {
    vi.useFakeTimers({ now: day })
    try {
      useGameStore.getState().startGame(teamSetup(2))
      const { container } = render(<App />)
      const hasFireworks = () => Boolean(container.querySelector('[data-board] [data-fireworks]'))
      expect(hasFireworks()).toBe(visible)
      act(() => vi.advanceTimersByTime(1000))
      expect(hasFireworks()).toBe(!visible)
    } finally {
      vi.useRealTimers()
    }
  })

  it('waits for Santa to land, then for the board and banner before unlocking the turn', () => {
    vi.useFakeTimers()
    const cue = vi.spyOn(sfx, 'santaCue')
    try {
      const store = useGameStore.getState
      store().startGame(teamSetup(2))
      const { turn, board } = store()
      render(<App />)
      for (let count = 1; count <= 2; count++) {
        cue.mockClear()
        act(() => store().startSanta())
        expect(screen.getByRole('main')).toHaveAttribute('inert')
        const length = board.length + (count - 1) * gameConfig.companion.extend.tiles
        act(() => vi.advanceTimersByTime(7599))
        expect(store().board).toHaveLength(length)
        expect(cue).toHaveBeenCalledWith('laugh')
        cue.mockClear()
        act(() => vi.advanceTimersByTime(1))
        expect(store().board).toHaveLength(length + gameConfig.companion.extend.tiles)
        expect(store().santa?.stage).toBe('expanding')
        expect(screen.queryByText('Vrolijk kerstfeest!')).not.toBeInTheDocument()
        act(() => vi.advanceTimersByTime(1399))
        expect(cue).toHaveBeenCalledExactlyOnceWith('fuse')
        act(() => vi.advanceTimersByTime(1))
        expect(cue.mock.calls).toEqual([['fuse'], ['burst']])
        act(() => vi.advanceTimersByTime(3600))
        expect(cue.mock.calls.filter(([name]) => name.startsWith('tap'))).toHaveLength(
          gameConfig.companion.extend.tiles,
        )
        expect(cue).toHaveBeenCalledWith('land')
        expect(screen.getByText('Vrolijk kerstfeest!')).toBeInTheDocument()
        act(() => vi.advanceTimersByTime(2000))
        expect(screen.getByRole('main')).not.toHaveAttribute('inert')
        expect(store().turn).toBe(turn)
        expect(store().santa).toBeUndefined()
      }
    } finally {
      cue.mockRestore()
      vi.useRealTimers()
    }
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
    fireEvent.click(screen.getByRole('button', { name: question!.nl!.choices[0] }))
    fireEvent.click(screen.getByRole('button', { name: 'Verder' }))
    expect(['positiveWheel', 'negativeWheel']).toContain(useGameStore.getState().turn.step)
    expect(screen.getByRole('button', { name: 'Draai!' })).toBeInTheDocument()

    act(() => useGameStore.getState().applyWheelSegment('nothing'))
    await waitFor(() => expect(useGameStore.getState().turn.step).toBe('postTile'))
    fireEvent.click(screen.getByRole('button', { name: 'Beëindig beurt' }))

    expect(screen.getByRole('listitem', { current: true })).toHaveTextContent('Blauw')
    expect(screen.getByRole('button', { name: 'Dobbel!' })).toBeInTheDocument()
  })

  it('shows the first roll and enables the die again before moving', async () => {
    const store = useGameStore.getState()
    store.startGame(teamSetup(2))
    useGameStore.setState({ turn: { step: 'chance', chanceCardId: 'start-double-roll' } })
    store.revealChanceCard()
    store.dismissChanceCard()
    store.endTurn()
    useGameStore.setState({ turn: { step: 'postTile' } })
    store.endTurn()
    render(<App />)
    expect(screen.getByText('Dubbel gooien! Beurten over: 3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dobbel!' }))
    const first = useGameStore.getState().turn.roll!
    expect(await screen.findByText(`Eerste worp: ${first}. Gooi nog eens!`)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dobbel!' }))
    const second = useGameStore.getState().turn.roll!
    await waitFor(() => expect(useGameStore.getState().teams[0].position).toBe(first + second), {
      timeout: 4000,
    })
  })

  it('spins the swap wheel with only opponents and names the chosen team', async () => {
    const store = useGameStore.getState()
    store.startGame(teamSetup(3))
    store.scatterTeams([3, 7, 11])
    useGameStore.setState({ turn: { step: 'chance', chanceCardId: 'swap-wheel' } })
    render(<App />)
    expect(screen.getByText(/^Wissel van plek!/)).toBeInTheDocument()
    const next = await screen.findByRole('button', { name: 'Verder' })
    await waitFor(() => expect(next).toBeEnabled())
    fireEvent.click(next)
    const spin = screen.getByRole('button', { name: 'Draai!' })
    expect(spin).not.toHaveTextContent('Rood')
    expect(spin).toHaveTextContent('Blauw')
    expect(spin).toHaveTextContent('Groen')
    fireEvent.click(spin)
    await waitFor(() => expect(useGameStore.getState().turn.step).toBe('postTile'))
    const { teams } = useGameStore.getState()
    const target = teams.find((team) => team.position === 3)!
    expect(target.id).not.toBe(teams[0].id)
    expect(
      screen.getByText(`Je hebt van plek gewisseld met team ${target.name}`),
    ).toBeInTheDocument()
  })

  it('buys and equips a cosmetic, reports the cost, and removes it for free', () => {
    const { container } = render(<App />)
    act(() => useGameStore.getState().startGame(teamSetup(2)))
    const cosmeticPrice = gameConfig.shop.cosmetics.find(({ id }) => id === 'sunglasses')!.price
    act(() => useGameStore.getState().addMoney('team-1', cosmeticPrice + 200))
    expect(screen.queryByText('+ƒ500')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Shop' }))
    const shop = within(screen.getByRole('dialog', { name: 'Shop van team Rood' }))
    expect(shop.getByText('Quinne')).toBeVisible()
    expect(shop.getByRole('button', { name: 'Koop ƒ2000: Gouden pion' })).toBeDisabled()
    fireEvent.click(
      shop.getByRole('button', {
        name: `Koop ${gameConfig.economy.currencySymbol}${cosmeticPrice}: Zonnebril`,
      }),
    )
    expect(shop.getByText('ƒ200')).toBeInTheDocument()
    expect(container.querySelector('main > div [data-cosmetic="sunglasses"]')).not.toBeNull()
    fireEvent.click(shop.getByRole('button', { name: 'Afzetten: Zonnebril' }))
    expect(shop.getByRole('button', { name: 'Aandoen: Zonnebril' })).toBeEnabled()
    expect(shop.getByText('ƒ200')).toBeInTheDocument()
    fireEvent.click(shop.getByRole('button', { name: 'Klaar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.getByText(`−${gameConfig.economy.currencySymbol}${cosmeticPrice}`),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Shop' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('buys a shield, shows it on the team and announces what it blocks', () => {
    render(<App />)
    act(() => useGameStore.getState().startGame(teamSetup(2)))
    const shieldPrice = gameConfig.shop.items.find(({ id }) => id === 'shield')!.price
    act(() => useGameStore.getState().addMoney('team-1', shieldPrice + 750))
    fireEvent.click(screen.getByRole('button', { name: 'Shop' }))
    fireEvent.click(
      screen.getByRole('button', {
        name: `Koop ${gameConfig.economy.currencySymbol}${shieldPrice}: Schild`,
      }),
    )
    expect(screen.getByRole('button', { name: 'Actief: Schild' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Klaar' }))
    expect(screen.getByRole('img', { name: 'Schild actief' })).toBeInTheDocument()
    act(() => {
      useGameStore.setState({ turn: { step: 'negativeWheel' } })
      useGameStore.getState().applyWheelSegment('bankrupt')
    })
    expect(screen.getByText('Geblokkeerd!')).toBeInTheDocument()
    expect(screen.getByText('Het schild van team Rood blokkeert: Bankcorrupt')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Schild actief' })).not.toBeInTheDocument()
    expect(useGameStore.getState().teams[0].money).toBe(750)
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
    expect(screen.queryByText('−ƒ0')).not.toBeInTheDocument()
  })

  it('shows the next team its own money when the bankruptcy scene is cut short', async () => {
    render(<App />)
    act(() => {
      useGameStore.getState().startGame(teamSetup(2))
      useGameStore.getState().addMoney('team-1', 4000)
      useGameStore.getState().addMoney('team-2', 300)
      useGameStore.setState({ turn: { step: 'chance', chanceCardId: 'chance-bankrupt' } })
    })
    const next = await screen.findByRole('button', { name: 'Verder' })
    await waitFor(() => expect(next).toBeEnabled())
    fireEvent.click(next)
    fireEvent.click(screen.getByRole('button', { name: 'Beëindig beurt' }))
    const current = screen.getByRole('listitem', { current: true })
    expect(current).toHaveTextContent('Blauw')
    expect(current).toHaveTextContent('ƒ300')
    expect(current).not.toHaveTextContent('ƒ4000')
  })

  it.each([
    ['everyone-gets-500', 'Iedereen krijgt ƒ500'],
    ['start-with-5000', 'Terug naar start en ontvang ƒ5000'],
  ])('reports the amount of the %s card after closing it', (chanceCardId, message) => {
    const store = useGameStore.getState()
    store.startGame(teamSetup(2))
    useGameStore.setState({ turn: { step: 'chance', chanceCardId } })
    store.revealChanceCard()
    store.dismissChanceCard()
    render(<App />)
    expect(screen.getByText(message)).toBeInTheDocument()
  })

  it('celebrates the team at the finish and lets everyone play again', () => {
    render(<App />)
    act(() => useGameStore.getState().startGame(teamSetup(2)))
    act(() => {
      const { teams, board } = useGameStore.getState()
      useGameStore.setState({
        phase: 'finished',
        teams: [
          { ...teams[0], money: 5000 },
          { ...teams[1], position: board.length - 1 },
        ],
      })
    })

    expect(screen.getByRole('heading', { name: 'Team Blauw wint!' })).toBeInTheDocument()
    const [red, blue] = screen.getAllByRole('listitem')
    expect(red).not.toHaveAttribute('data-winner')
    expect(red).toHaveTextContent('ƒ5000')
    expect(blue).toHaveAttribute('data-winner', 'true')
    expect(blue).toHaveTextContent('Speler 2')

    fireEvent.click(screen.getByRole('button', { name: 'Nog een keer' }))
    expect(useGameStore.getState().phase).toBe('setup')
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

  it('rolls the die once for the 30 seconds result', async () => {
    render(<App />)
    act(() => {
      useGameStore.getState().startGame(teamSetup(2))
      useGameStore.setState({ turn: { step: '30seconds', thirtyStage: 'scoring' } })
    })
    fireEvent.click(screen.getByRole('button', { name: '4' }))
    fireEvent.click(screen.getByRole('button', { name: 'Dobbel!' }))
    expect(screen.queryByRole('button', { name: 'Dobbel!' })).not.toBeInTheDocument()
    expect(useGameStore.getState().turn.thirtyStage).toBe('scoring')

    await waitFor(() => expect(useGameStore.getState().turn.thirtyStage).toBe('result'), {
      timeout: 4000,
    })
    const { thirtyDie, thirtyResult } = useGameStore.getState().turn
    expect(thirtyDie).toBeGreaterThanOrEqual(gameConfig.die.min)
    expect(thirtyDie).toBeLessThanOrEqual(gameConfig.die.max)
    expect(thirtyResult).toBe(4 - thirtyDie!)
  })

  it('only lets the die be clicked before the roll', () => {
    render(<App />)
    act(() => useGameStore.getState().startGame(teamSetup(2)))
    fireEvent.click(screen.getByRole('button', { name: 'Dobbel!' }))
    expect(useGameStore.getState().turn.step).toBe('rolling')
    expect(screen.queryByRole('button', { name: 'Dobbel!' })).not.toBeInTheDocument()
  })
})
