import { describe, expect, it } from 'vitest'
import { spinTarget } from './wheel'

describe('spinTarget', () => {
  it.each([2, 6, 8])('lands the pointer inside the chosen segment (%i segments)', (count) => {
    const segment = 360 / count
    for (let index = 0; index < count; index++) {
      for (const current of [0, 123.4, 1800]) {
        const target = spinTarget(current, index, count)
        expect(target).toBeGreaterThanOrEqual(current + 5 * 360)
        const underPointer = (((-target % 360) + 360) % 360) / segment
        expect(Math.floor(underPointer)).toBe(index)
      }
    }
  })
})
