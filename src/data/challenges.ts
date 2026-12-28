import { gameConfig } from '../config/game.config'
import type { TileType } from '../config/types'
import { questionPool } from '../lib/turn'
import { allLogos, logos as realLogos, type Logo } from './logos'
import {
  availableClips,
  musicClips as realClips,
  type MusicClip,
  weightMusicVariants,
} from './music'
import { questions as realQuestions, type TriviaQuestion } from './questions'
import { testClips, testLogos, testQuestions } from './testData'

const { testMode } = gameConfig
const logos = testMode ? testLogos : realLogos
const musicClips = testMode ? testClips : realClips
const questions = testMode ? testQuestions : realQuestions

export type Challenge =
  | { kind: 'trivia'; question: TriviaQuestion }
  | { kind: 'logo'; logo: Logo }
  | { kind: 'music'; clip: MusicClip }

// Resolves a turn's questionId by its namespace prefix.
export function getChallenge(id: string | undefined): Challenge | undefined {
  if (id?.startsWith('logo:')) {
    const logo = (testMode ? testLogos : allLogos).find((candidate) => candidate.id === id)
    return logo && { kind: 'logo', logo }
  }
  if (id?.startsWith('music:')) {
    const clip = musicClips.find((candidate) => candidate.id === id)
    return clip && { kind: 'music', clip }
  }
  const question = questions.find((candidate) => candidate.id === id)
  return question && { kind: 'trivia', question }
}

// Logo and music tiles draw from their own pool; an empty pool falls back to trivia.
export function challengePool(tileType: TileType, usedIds: string[] = []): { id: string }[] {
  if (tileType === 'logo' && logos.length > 0) return logos
  if (tileType === 'music' && musicClips.length > 0) {
    return weightMusicVariants(
      availableClips(musicClips, usedIds),
      gameConfig.weights.musicVariants,
    )
  }
  return questionPool(tileType, questions)
}
