import { describe, expect, it } from 'vitest'
import { SNAKE_WIDTH, snakeOutline, snakeSpine } from './snake'

const head = { x: 450, y: 100 }
const tail = { x: 150, y: 420 }

describe('snakeSpine', () => {
  const spine = snakeSpine(head, tail, 16)

  it('runs from the head to the tail', () => {
    expect(spine).toHaveLength(17)
    expect(spine[0]).toMatchObject(head)
    expect(spine[16].x).toBeCloseTo(tail.x)
    expect(spine[16].y).toBeCloseTo(tail.y)
  })

  it('tapers from full width at the head to a point at the tail', () => {
    expect(spine[0].width).toBe(SNAKE_WIDTH)
    expect(spine[16].width).toBe(0)
    for (let i = 1; i < spine.length; i++) {
      expect(spine[i].width).toBeLessThan(spine[i - 1].width)
    }
  })
})

describe('snakeOutline', () => {
  it('is a closed path with both sides of the body', () => {
    const spine = snakeSpine(head, tail, 8)
    const outline = snakeOutline(spine)
    expect(outline.startsWith('M')).toBe(true)
    expect(outline.endsWith('Z')).toBe(true)
    expect(outline.split('L')).toHaveLength(spine.length * 2)
  })
})
