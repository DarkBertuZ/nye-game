import { describe, expect, it } from 'vitest'
import { pickSegment, segmentArcs, segmentAt, segmentPath, spinTarget } from './wheel'

const WEIGHT_SETS = [[[1, 1]], [[1, 1, 1, 1, 1, 1]], [[2, 1, 0.5, 3, 1.5]], [[10, 0.5, 0.5]]]

describe('segmentArcs', () => {
  it('sizes arcs proportionally to weight and covers the full circle', () => {
    const arcs = segmentArcs([1, 3])
    expect(arcs[0]).toEqual({ start: 0, end: 90 })
    expect(arcs[1]).toEqual({ start: 90, end: 360 })
  })
})

describe('spinTarget', () => {
  it.each(WEIGHT_SETS)('lands the pointer inside the chosen segment (%j)', (weights) => {
    for (let index = 0; index < weights.length; index++) {
      for (const current of [0, 123.4, 1800]) {
        const target = spinTarget(current, weights, index)
        expect(target).toBeGreaterThanOrEqual(current + 5 * 360)
        expect(segmentAt(weights, target)).toBe(index)
      }
    }
  })
})

describe('pickSegment', () => {
  it('picks proportionally to the weights', () => {
    const weights = [1, 3]
    expect(pickSegment(weights, () => 0)).toBe(0)
    expect(pickSegment(weights, () => 0.24)).toBe(0)
    expect(pickSegment(weights, () => 0.26)).toBe(1)
    expect(pickSegment(weights, () => 0.999)).toBe(1)
  })

  it('never picks a segment with weight 0', () => {
    const weights = [0, 1, 0, 1, 0]
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      expect([1, 3]).toContain(pickSegment(weights, () => r))
    }
  })
})

describe('segmentPath', () => {
  it('uses the large-arc flag for arcs wider than 180 degrees', () => {
    expect(segmentPath({ start: 0, end: 270 }, 95)).toContain('0 1 1')
    expect(segmentPath({ start: 0, end: 90 }, 95)).toContain('0 0 1')
  })
})
