import { describe, expect, it } from 'vitest'
import { mapApiQuestion, withDutch, type ApiQuestion } from './trivia.ts'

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

describe('withDutch', () => {
  const question = mapApiQuestion(api, 'food')!

  it('adds the translation in the order of the English choices', () => {
    expect(withDutch(question, ['Vraag?', 'a', 'b', 'c', 'd'])).toEqual({
      ...question,
      nl: { text: 'Vraag?', choices: ['a', 'b', 'c', 'd'] },
    })
  })

  it('keeps the English choices when translated answers collide', () => {
    const { nl } = withDutch(question, ['Vraag?', 'a', 'a', 'c', 'd'])
    expect(nl).toEqual({ text: 'Vraag?', choices: question.choices })
  })

  it('rejects an incomplete translation', () => {
    expect(() => withDutch(question, ['Vraag?', 'a'])).toThrow('trivia:abc')
  })
})
