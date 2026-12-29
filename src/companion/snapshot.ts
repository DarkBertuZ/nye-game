import type { DuelStage, Phase, TurnStep } from '../store/gameStore'

// What the TV tells the phone about the game.
export interface CompanionSnapshot {
  phase: Phase
  step: TurnStep
  currentTeamId?: string
  teams: { id: string; name: string; color: string; money: number }[]
  tileCount: number
  snakeTrapArmed: boolean
  music?: { volume: number; muted: boolean }
  santaActive?: boolean
  santaBlocked?: boolean
  drawingActive?: boolean
  drawingStarted?: boolean
  drawingStrokes?: string
  drawingCategory?: string
  drawingWord?: string
  thirtySeconds?: { stage: 'ready' | 'active' | 'scoring' | 'result'; words?: string[] }
  duel?: {
    id: string
    stage: DuelStage
    prompt?: string
    unit?: string
    teams: {
      id: string
      name: string
      color: string
      // The phone that plays for this team.
      clientId?: string
      joined: boolean
      claimed: boolean
      claimable: boolean
      answered: boolean
    }[]
  }
}

// What the relay streams to the phone.
export interface CompanionStatus {
  tvConnected: boolean
  snapshot?: CompanionSnapshot
}

// The relay passes on whatever was posted to it; drop a snapshot that is not shaped right.
export function parseStatus(input: unknown): CompanionStatus {
  const { tvConnected, snapshot } = (input ?? {}) as Partial<Record<keyof CompanionStatus, unknown>>
  const valid =
    typeof snapshot === 'object' &&
    snapshot !== null &&
    Array.isArray((snapshot as CompanionSnapshot).teams)
  return {
    tvConnected: tvConnected === true,
    snapshot: valid ? (snapshot as CompanionSnapshot) : undefined,
  }
}

// Which buttons make sense right now; the TV checks again before it acts.
export function availability(snapshot: CompanionSnapshot | undefined) {
  const playing = snapshot?.phase === 'playing'
  if (snapshot?.duel || snapshot?.santaActive) {
    return {
      draw: false,
      rerollQuestion: false,
      fakeBankrupt: false,
      money: false,
      extendBoard: false,
      snakeTrap: false,
      viking: false,
      thief: false,
      start30Seconds: false,
    }
  }
  const idle = playing && (snapshot.step === 'preRoll' || snapshot.step === 'postTile')
  return {
    draw: playing && snapshot?.step === 'draw',
    rerollQuestion: playing && snapshot.step === 'question',
    fakeBankrupt: idle,
    money: playing,
    extendBoard: idle && !snapshot.santaBlocked,
    snakeTrap: playing,
    viking: playing,
    thief: playing,
    start30Seconds:
      playing && snapshot.step === '30seconds' && snapshot.thirtySeconds?.stage === 'ready',
  }
}
