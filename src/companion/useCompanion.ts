import { useEffect, useEffectEvent } from 'react'
import { gameConfig } from '../config/game.config'
import { isIdle, useGameStore } from '../store/gameStore'
import {
  EVENTS_PATH,
  MAX_DRAWING_LENGTH,
  parseCommand,
  STATE_PATH,
  type CompanionCommand,
} from './protocol'
import type { CompanionSnapshot } from './snapshot'

type GameState = ReturnType<typeof useGameStore.getState>

export function toSnapshot(state: GameState, santaBlocked = false): CompanionSnapshot {
  return {
    phase: state.phase,
    step: state.turn.step,
    currentTeamId: state.teams[state.currentTeamIndex]?.id,
    teams: state.teams.map(({ id, name, color, money }) => ({ id, name, color, money })),
    tileCount: state.board.length,
    snakeTrapArmed: state.snakeTrapArmed,
    music: {
      volume: state.musicVolume ?? gameConfig.backgroundMusicVolume,
      muted: state.musicMuted,
    },
    santaActive: Boolean(state.santa),
    santaBlocked,
    drawingActive: state.turn.step === 'draw',
    drawingStarted: state.turn.step === 'draw' && Boolean(state.turn.message),
    drawingStrokes: state.turn.segmentId,
    drawingCategory: state.turn.drawCategory,
    drawingWord: state.turn.drawWord,
    ...(state.turn.step === '30seconds' && state.turn.thirtyStage
      ? {
          thirtySeconds: {
            stage: state.turn.thirtyStage,
            ...(state.turn.thirtyWords ? { words: state.turn.thirtyWords } : {}),
          },
        }
      : {}),
    ...(state.duel
      ? {
          duel: {
            id: state.duel.id ?? `${state.duel.tileIndex}-${state.duel.landingTeamId}`,
            stage: state.duel.stage,
            ...(state.duel.stage !== 'join'
              ? { prompt: state.duel.question.prompt, unit: state.duel.question.unit }
              : {}),
            teams: state.duel.teamIds.flatMap((id) => {
              const team = state.teams.find((candidate) => candidate.id === id)
              if (!team) return []
              const teamOwner = Object.entries(state.duel!.clientTeams ?? {}).find(
                ([, claimedTeamId]) => claimedTeamId === id,
              )?.[0]
              const ownerHasMultipleTeams = teamOwner
                ? Object.values(state.duel!.clientTeams ?? {}).filter((claimedTeamId) => {
                    return Object.entries(state.duel!.clientTeams ?? {}).some(
                      ([owner, ownedTeamId]) =>
                        owner === teamOwner && ownedTeamId === claimedTeamId,
                    )
                  }).length > 1
                : false
              const answered = Object.hasOwn(state.duel!.answers, id)
              return [
                {
                  id,
                  name: team.name,
                  color: team.color,
                  clientId: teamOwner,
                  joined: state.duel!.joinedTeamIds.includes(id),
                  claimed: Boolean(teamOwner),
                  claimable: !teamOwner || (ownerHasMultipleTeams && !answered),
                  answered,
                },
              ]
            }),
          },
        }
      : {}),
  }
}

export interface CompanionHandlers {
  santaBlocked?: boolean
  // Show the bankrupt animation for this team without taking its money.
  onFakeBankrupt: (teamId: string, money: number) => void
  // Money was added to a team.
  onGift: (teamId: string) => void
  onViking?: () => void
  onThief?: (teamId: string) => void
  onMegaWheelDemo?: () => void
  // Show the Verdubbelinda animation for this roll without doubling anything.
  onVerdubbelinda?: (value: number) => void
  // Show the shield animation for this team without using up a shield.
  onShield?: (teamName: string) => void
  onKnockback?: () => void
  onSkipSong?: (direction: 'next' | 'previous') => void
  onReset?: () => void
}

export function runCommand(
  command: CompanionCommand,
  handlers: CompanionHandlers,
  rng: () => number = Math.random,
) {
  const state = useGameStore.getState()
  // These also work outside a running game and during scenes.
  switch (command.type) {
    case 'skipSong':
      return handlers.onSkipSong?.(command.direction)
    case 'changeMusicVolume':
      return state.changeMusicVolume(command.direction)
    case 'muteMusic':
      return state.muteMusic(command.muted)
    case 'resetGame':
      state.resetGame()
      return handlers.onReset?.()
  }
  if (state.phase !== 'playing' || state.santa) return
  switch (command.type) {
    case 'rerollQuestion':
      return state.rerollQuestion()
    case 'addMoney':
      if (state.duel) return
      if (!state.teams.some((team) => team.id === command.teamId)) return
      state.addMoney(command.teamId, command.amount)
      if (command.amount > 0) handlers.onGift(command.teamId)
      return
    case 'fakeBankrupt': {
      // Not on top of a real bankruptcy.
      if (
        state.duel ||
        !isIdle(state.phase, state.turn.step) ||
        state.turn.segmentId === 'bankrupt'
      )
        return
      const team = state.teams[Math.floor(rng() * state.teams.length)]
      return handlers.onFakeBankrupt(team.id, team.money)
    }
    case 'extendBoard':
      if (!handlers.santaBlocked) state.startSanta()
      return
    case 'armSnakeTrap':
      return state.armSnakeTrap(command.armed)
    case 'startDrawing':
      if (state.turn.step === 'draw')
        useGameStore.setState({ turn: { ...state.turn, message: 'draw.started' } })
      return
    case 'drawing': {
      if (state.turn.step !== 'draw' || !state.turn.message) return
      const strokes = `${state.turn.segmentId ?? ''}${command.strokes}`
      // Cutting off the start would leave a path without its first M, which draws nothing.
      if (strokes.length > MAX_DRAWING_LENGTH) return
      useGameStore.setState({ turn: { ...state.turn, segmentId: strokes } })
      return
    }
    case 'clearDrawing':
      if (state.turn.step === 'draw' && state.turn.message)
        useGameStore.setState({ turn: { ...state.turn, segmentId: '' } })
      return
    case 'finishDrawing':
      if (state.turn.step === 'draw' && state.turn.message)
        useGameStore.setState({
          turn: {
            ...state.turn,
            step: 'postTile',
            message: command.correct ? 'draw.correct' : 'draw.incorrect',
          },
        })
      return
    case 'start30Seconds':
      return state.start30Seconds()
    case 'viking':
      if (state.duel) return
      handlers.onViking?.()
      return
    case 'thief': {
      if (state.duel) return
      if (state.teams.length === 0) return
      const team = state.teams[Math.floor(rng() * state.teams.length)]
      handlers.onThief?.(team.id)
      return
    }
    case 'megaWheelDemo':
      if (state.duel) return
      handlers.onMegaWheelDemo?.()
      return
    case 'verdubbelinda':
      if (state.duel) return
      handlers.onVerdubbelinda?.(1 + Math.floor(rng() * 6))
      return
    case 'shield':
      if (state.duel) return
      handlers.onShield?.(state.teams[state.currentTeamIndex].name)
      return
    case 'knockback':
      if (state.duel || state.turn.step === 'knockback') return
      handlers.onKnockback?.()
      return
    case 'joinDuelTeam':
      return state.joinDuelTeam(command.clientId, command.teamId)
    case 'submitDuelAnswer':
      return state.submitDuelAnswer(command.clientId, command.teamId, command.answer)
  }
}

// TV side: runs commands from the companion app and keeps it posted about the game.
// Only in dev, where the Vite plugin in server/ provides the relay.
export function useCompanion(handlers: CompanionHandlers) {
  const handle = useEffectEvent((command: CompanionCommand) => runCommand(command, handlers))
  const state = useGameStore()
  const { santaBlocked } = handlers
  const post = useEffectEvent(() => {
    void fetch(STATE_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toSnapshot(useGameStore.getState(), santaBlocked)),
    }).catch(() => {})
  })

  useEffect(() => {
    if (!import.meta.env.DEV || typeof EventSource === 'undefined') return
    const timer = setTimeout(post, 100)
    return () => clearTimeout(timer)
  }, [state, santaBlocked])

  useEffect(() => {
    if (!import.meta.env.DEV || typeof EventSource === 'undefined') return
    const source = new EventSource(EVENTS_PATH)
    source.onopen = () => post()
    source.onmessage = (event: MessageEvent<string>) => {
      let command: CompanionCommand | undefined
      try {
        command = parseCommand(JSON.parse(event.data))
      } catch {
        return
      }
      if (command) handle(command)
    }
    return () => source.close()
  }, [])
}
