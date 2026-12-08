// Kept apart from questions.ts so the fetch script can import it without the JSON data.
export type TriviaCategory = 'sport' | 'entertainment' | 'food' | 'world'

export interface TriviaQuestion {
  // Namespaced ("trivia:<apiId>") so logo and music ids can share usedQuestionIds.
  id: string
  category: TriviaCategory
  difficulty: string
  text: string
  choices: string[]
  answerIndex: number
}
