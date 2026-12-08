import { describe, expect, it } from 'vitest'
import { questions } from './questions'

describe('generated trivia data', () => {
  it('has well-formed questions', () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length)
    for (const q of questions) {
      expect(q.id).toMatch(/^trivia:/)
      expect(new Set(q.choices).size).toBe(4)
      expect(q.answerIndex).toBeGreaterThanOrEqual(0)
      expect(q.answerIndex).toBeLessThan(q.choices.length)
    }
  })

  it('has at least 50 questions per category', () => {
    for (const category of ['sport', 'entertainment', 'food', 'world']) {
      expect(questions.filter((q) => q.category === category).length).toBeGreaterThanOrEqual(50)
    }
  })
})
