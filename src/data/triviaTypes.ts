// Kept apart from questions.ts so the fetch script can import it without the JSON data.
export type TextCategory = 'sport' | 'entertainment' | 'food' | 'world'
export type TriviaCategory = TextCategory | 'geography'

interface Question {
  // Namespaced ("trivia:<apiId>") so logo and music ids can share usedQuestionIds.
  id: string
  difficulty: string
  text: string
  choices: string[]
  answerIndex: number
  // Only on English questions; choices are in the same order, so answerIndex is shared.
  nl?: { text: string; choices: string[] }
}

export interface GeographyQuestion extends Question {
  category: 'geography'
  image: { kind: 'landmark' | 'flag' | 'map'; file: string; alt: string }
}

export type TriviaQuestion =
  (Question & { category: TextCategory; image?: never }) | GeographyQuestion
