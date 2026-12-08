import { describe, expect, it } from 'vitest'
import { mapApiQuestion, type ApiQuestion } from './trivia.ts'

const api: ApiQuestion = {
  id: 'abc',
  type: 'text_choice',
  difficulty: 'easy',
  correctAnswer: 'Right',
  incorrectAnswers: ['A', 'B', 'C'],
  question: { text: 'Question?' },
}

describe('mapApiQuestion', () => {
  it('namespaces the id and keeps answerIndex on the correct answer after shuffling', () => {
    for (const rng of [() => 0, () => 0.5, () => 0.99]) {
      const q = mapApiQuestion(api, 'food', rng)!
      expect(q.id).toBe('trivia:abc')
      expect(q.category).toBe('food')
      expect(q.choices).toHaveLength(4)
      expect(q.choices[q.answerIndex]).toBe('Right')
    }
  })

  it('drops non-text questions', () => {
    expect(mapApiQuestion({ ...api, type: 'image_choice' }, 'food')).toBeNull()
  })
})
