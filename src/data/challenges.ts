import type { TileType } from '../config/types'
import { questionPool } from '../lib/turn'
import { logos, type Logo } from './logos'
import { questions, type TriviaQuestion } from './questions'

export type Challenge = { kind: 'trivia'; question: TriviaQuestion } | { kind: 'logo'; logo: Logo }

// Resolves a turn's questionId by its namespace prefix.
export function getChallenge(id: string | undefined): Challenge | undefined {
  if (id?.startsWith('logo:')) {
    const logo = logos.find((candidate) => candidate.id === id)
    return logo && { kind: 'logo', logo }
  }
  const question = questions.find((candidate) => candidate.id === id)
  return question && { kind: 'trivia', question }
}

// Logo tiles draw from the logo pool; an empty pool falls back to trivia.
// shortcut: music tiles ask a random trivia question until 3.3 adds their own pool.
export function challengePool(tileType: TileType): { id: string }[] {
  return tileType === 'logo' && logos.length > 0 ? logos : questionPool(tileType, questions)
}
