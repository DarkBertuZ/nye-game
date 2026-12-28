import { describe, expect, it } from 'vitest'
import { questions } from './questions'
import { testQuestions } from './testData'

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

  it('has a Dutch translation for every English question', () => {
    for (const q of questions.filter((question) => question.category !== 'geography')) {
      expect(q.nl?.text, q.id).toBeTruthy()
      expect(new Set(q.nl?.choices).size, q.id).toBe(4)
    }
  })

  it('has at least 50 questions per category', () => {
    for (const category of ['sport', 'entertainment', 'food', 'world', 'geography']) {
      expect(questions.filter((q) => q.category === category).length).toBeGreaterThanOrEqual(50)
    }
  })

  it('has a balanced geography set and separate practice images', () => {
    const images = questions.filter((question) => question.category === 'geography')
    const practice = testQuestions.filter((question) => question.category === 'geography')
    for (const kind of ['landmark', 'flag', 'map']) {
      expect(images.filter((question) => question.image.kind === kind)).toHaveLength(50)
      expect(practice.filter((question) => question.image.kind === kind)).toHaveLength(1)
    }
    const files = [...images, ...practice].map((question) => question.image.file)
    expect(new Set(files).size).toBe(files.length)
    const assets = import.meta.glob('/public/img/geography/*.{svg,webp}', { query: '?url' })
    for (const file of files) expect(`/public${file}` in assets, file).toBe(true)
  })
})
