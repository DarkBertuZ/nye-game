import type { TextCategory, TriviaQuestion } from '../src/data/triviaTypes.ts'

// Our tile category -> The Trivia API category (world has two).
export const API_CATEGORIES: [TextCategory, string][] = [
  ['sport', 'sport_and_leisure'],
  ['entertainment', 'film_and_tv'],
  ['food', 'food_and_drink'],
  ['world', 'science'],
  ['world', 'geography'],
]

export interface ApiQuestion {
  id: string
  type: string
  difficulty: string
  correctAnswer: string
  incorrectAnswers: string[]
  question: { text: string }
}

export function withDutch(question: TriviaQuestion, [text, ...choices]: string[]): TriviaQuestion {
  if (!text || choices.length !== question.choices.length) {
    throw new Error(`Incomplete translation for ${question.id}`)
  }
  // Two answers can translate to the same Dutch word; then the English ones stay.
  const distinct = new Set(choices).size === choices.length
  return { ...question, nl: { text, choices: distinct ? choices : question.choices } }
}

// Shuffles the choices once, so the button order stays stable on every render.
export function mapApiQuestion(
  api: ApiQuestion,
  category: TextCategory,
  rng: () => number = Math.random,
): TriviaQuestion | null {
  if (api.type !== 'text_choice') return null
  const choices = [api.correctAnswer, ...api.incorrectAnswers]
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[choices[i], choices[j]] = [choices[j], choices[i]]
  }
  return {
    id: `trivia:${api.id}`,
    category,
    difficulty: api.difficulty,
    text: api.question.text,
    choices,
    answerIndex: choices.indexOf(api.correctAnswer),
  }
}
