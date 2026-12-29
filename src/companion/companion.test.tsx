import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { gameConfig } from '../config/game.config'
import { useGameStore } from '../store/gameStore'
import { CompanionApp } from './CompanionApp'
import { COMMAND_PATH } from './protocol'
import type { CompanionStatus } from './snapshot'
import { runCommand, toSnapshot } from './useCompanion'

const store = () => useGameStore.getState()

const startGame = () =>
  store().startGame({
    teams: ['Rood', 'Blauw'].map((name, i) => ({
      name,
      color: ['#e63946', '#4cc9f0'][i],
      pawn: (['snowman', 'rocket'] as const)[i],
      players: [`Speler ${i + 1}`],
    })),
  })

describe('runCommand', () => {
  const handlers = { onFakeBankrupt: vi.fn(), onGift: vi.fn() }

  beforeEach(() => {
    store().resetGame()
    vi.clearAllMocks()
  })

  it('does nothing without a running game', () => {
    runCommand({ type: 'fakeBankrupt' }, handlers)
    runCommand({ type: 'addMoney', teamId: 'team-1', amount: 100 }, handlers)
    expect(handlers.onFakeBankrupt).not.toHaveBeenCalled()
    expect(handlers.onGift).not.toHaveBeenCalled()
  })

  it('shows a fake bankruptcy for a random team without taking money', () => {
    startGame()
    const startingMoney = gameConfig.economy.startMoney
    runCommand({ type: 'fakeBankrupt' }, handlers, () => 0.99)
    expect(handlers.onFakeBankrupt).toHaveBeenCalledWith('team-2', startingMoney)
    expect(store().teams.map((team) => team.money)).toEqual([startingMoney, startingMoney])

    useGameStore.setState({ turn: { step: 'question' } })
    runCommand({ type: 'fakeBankrupt' }, handlers)
    expect(handlers.onFakeBankrupt).toHaveBeenCalledTimes(1)
  })

  it('gives and takes money, with coins only for a gift', () => {
    startGame()
    const startingMoney = gameConfig.economy.startMoney
    runCommand({ type: 'addMoney', teamId: 'team-1', amount: 1000 }, handlers)
    runCommand({ type: 'addMoney', teamId: 'team-2', amount: -200 }, handlers)
    runCommand({ type: 'addMoney', teamId: 'team-9', amount: 1000 }, handlers)
    expect(store().teams.map((team) => team.money)).toEqual([
      startingMoney + 1000,
      Math.max(0, startingMoney - 200),
    ])
    expect(handlers.onGift).toHaveBeenCalledExactlyOnceWith('team-1')
  })

  it('shows Verdubbelinda without changing the game', () => {
    startGame()
    const before = store()
    const onVerdubbelinda = vi.fn()
    runCommand({ type: 'verdubbelinda' }, { ...handlers, onVerdubbelinda }, () => 0.99)
    expect(onVerdubbelinda).toHaveBeenCalledExactlyOnceWith(6)
    expect(store()).toBe(before)
  })

  it('shows the shield without changing the game', () => {
    startGame()
    const before = store()
    const onShield = vi.fn()
    runCommand({ type: 'shield' }, { ...handlers, onShield })
    expect(onShield).toHaveBeenCalledExactlyOnceWith('Rood')
    expect(store()).toBe(before)
  })

  it('previews the bat swing without moving any teams', () => {
    startGame()
    const before = store()
    const onKnockback = vi.fn()
    runCommand({ type: 'knockback' }, { ...handlers, onKnockback })
    expect(onKnockback).toHaveBeenCalledOnce()
    expect(store()).toBe(before)
  })

  it('keeps the start of a long drawing, so the path stays valid', () => {
    startGame()
    useGameStore.setState({ turn: { step: 'draw', message: 'draw.started' } })
    runCommand({ type: 'drawing', strokes: ' M100,100' }, handlers)
    for (let i = 0; i < 500; i++) {
      runCommand({ type: 'drawing', strokes: ' L123,234 L124,235 L125,236' }, handlers)
    }
    expect(store().turn.segmentId).toMatch(/^ M100,100 L123,234/)
    expect(store().turn.segmentId).toHaveLength(9 + 500 * 27)
  })

  it('controls the music and keeps its settings when the game is reset, even during Santa', () => {
    const onSkipSong = vi.fn()
    const onReset = vi.fn()
    const all = { ...handlers, onSkipSong, onReset }
    useGameStore.setState({ musicVolume: undefined, musicMuted: false })
    startGame()
    store().startSanta()
    runCommand({ type: 'skipSong', direction: 'previous' }, all)
    expect(onSkipSong).toHaveBeenCalledExactlyOnceWith('previous')
    runCommand({ type: 'changeMusicVolume', direction: 'up' }, all)
    runCommand({ type: 'muteMusic', muted: true }, all)
    runCommand({ type: 'resetGame' }, all)
    expect(onReset).toHaveBeenCalledOnce()
    expect(store()).toMatchObject({ phase: 'setup', teams: [], santa: undefined })
    const { music } = toSnapshot(store())
    expect(music?.muted).toBe(true)
    expect(music?.volume).toBeCloseTo(gameConfig.backgroundMusicVolume * 1.25)

    for (let i = 0; i < 40; i++) store().changeMusicVolume('up')
    expect(store().musicVolume).toBe(1)
    useGameStore.setState({ musicVolume: undefined, musicMuted: false })
  })

  it('waits for Santa and blocks stale companion commands until the gift is delivered', () => {
    startGame()
    const length = store().board.length
    runCommand({ type: 'armSnakeTrap', armed: true }, handlers)
    runCommand({ type: 'extendBoard' }, { ...handlers, santaBlocked: true })
    expect(store().santa).toBeUndefined()
    runCommand({ type: 'extendBoard' }, handlers)
    const intro = store().santa!
    runCommand({ type: 'extendBoard' }, handlers)
    runCommand({ type: 'armSnakeTrap', armed: false }, handlers)
    runCommand({ type: 'fakeBankrupt' }, handlers)
    expect(handlers.onFakeBankrupt).not.toHaveBeenCalled()
    expect(toSnapshot(store())).toMatchObject({ santaActive: true, tileCount: length })
    store().advanceSanta(intro)
    expect(toSnapshot(store())).toMatchObject({
      phase: 'playing',
      step: 'preRoll',
      currentTeamId: 'team-1',
      snakeTrapArmed: true,
      tileCount: length + gameConfig.companion.extend.tiles,
    })
  })
})

describe('CompanionApp', () => {
  class FakeEventSource {
    static current: FakeEventSource
    onmessage?: (event: { data: string }) => void
    onopen?: () => void
    constructor() {
      FakeEventSource.current = this
    }
    close() {}
  }
  const fetchMock = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })))

  beforeEach(() => {
    vi.stubGlobal('EventSource', FakeEventSource)
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
  })

  afterEach(() => vi.unstubAllGlobals())

  const receive = (status: CompanionStatus) =>
    act(() => {
      FakeEventSource.current.onopen?.()
      FakeEventSource.current.onmessage?.({ data: JSON.stringify(status) })
    })

  const login = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }))
    fireEvent.change(screen.getByLabelText('Pincode'), {
      target: { value: String(gameConfig.companion.pin) },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Inloggen' }))
  }

  it('says when the tv is not connected and disables the buttons', () => {
    render(<CompanionApp />)
    receive({ tvConnected: false })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    login()
    expect(screen.getByRole('status')).toHaveTextContent('Tv niet verbonden')
    expect(screen.getByRole('button', { name: 'Santa: bord +10' })).toBeDisabled()
  })

  it('lets a phone pick another team when someone else was first', () => {
    render(<CompanionApp />)
    store().resetGame()
    startGame()
    useGameStore.setState({
      teams: store().teams.map((team, i) => (i === 1 ? { ...team, position: 3 } : team)),
      turn: {
        step: 'moving',
        move: { path: [0, 1, 2, 3], style: 'walk', then: 'landing' },
      },
      ribbons: [],
    })
    store().completeMove()
    store().advanceDuel()
    const sync = () => receive({ tvConnected: true, snapshot: toSnapshot(store()) })
    sync()
    fireEvent.click(screen.getByRole('button', { name: 'Rood' }))
    // The other phone's command reaches the tv first.
    store().joinDuelTeam('other-phone', 'team-1')
    store().joinDuelTeam(localStorage.getItem('nye-duel-client-id')!, 'team-1')
    sync()
    expect(screen.queryByText('Team Rood is ingelogd')).not.toBeInTheDocument()
    expect(screen.getByText('Dit team is al ingelogd')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Blauw' }))
    store().joinDuelTeam(localStorage.getItem('nye-duel-client-id')!, 'team-2')
    sync()
    expect(screen.getByText('Team Blauw is ingelogd')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Antwoord vastzetten' })).toBeInTheDocument()
  })

  it('only resets the game after a confirmation', () => {
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)
    render(<CompanionApp />)
    startGame()
    receive({ tvConnected: true, snapshot: toSnapshot(store()) })
    login()

    const reset = screen.getByRole('button', { name: 'Spel resetten' })
    fireEvent.click(reset)
    expect(confirm).toHaveBeenCalledOnce()
    expect(fetchMock).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    fireEvent.click(reset)
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      COMMAND_PATH,
      expect.objectContaining({ body: JSON.stringify({ type: 'resetGame' }) }),
    )
  })

  it('enables the buttons that fit the game and sends commands', () => {
    render(<CompanionApp />)
    store().resetGame()
    startGame()
    receive({ tvConnected: true, snapshot: toSnapshot(store()) })
    login()

    expect(screen.getByRole('status')).toHaveTextContent('Aan de beurt: Rood')
    expect(screen.getByRole('button', { name: 'Vraag opnieuw' })).toBeDisabled()
    const preview = screen.getByRole('button', { name: 'Quinne' })
    expect(preview).toHaveTextContent('Quinne')
    fireEvent.click(preview)
    fireEvent.click(screen.getByRole('button', { name: 'Santa: bord +10' }))
    fireEvent.click(screen.getByRole('radio', { name: 'ƒ1000' }))
    fireEvent.click(screen.getByRole('button', { name: '−ƒ1000 van Blauw' }))

    const bodies = fetchMock.mock.calls.map((call) => {
      const [url, init] = call as unknown as [string, RequestInit]
      expect(url).toBe(COMMAND_PATH)
      return JSON.parse(init.body as string) as unknown
    })
    expect(bodies).toEqual([
      { type: 'knockback' },
      { type: 'extendBoard' },
      { type: 'addMoney', teamId: 'team-2', amount: -1000 },
    ])
    store().startSanta()
    receive({ tvConnected: true, snapshot: toSnapshot(store()) })
    expect(screen.getByRole('button', { name: 'Santa: bord +10' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Tornado' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '−ƒ1000 van Blauw' })).toBeDisabled()
  })
})
