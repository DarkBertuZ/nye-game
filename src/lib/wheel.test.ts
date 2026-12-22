import { describe, expect, it } from 'vitest'
import {
  labelFontSize,
  pickSegment,
  radialLabelFits,
  segmentArcs,
  segmentAt,
  segmentPath,
  spinTarget,
} from './wheel'

const WEIGHT_SETS = [[[1, 1]], [[1, 1, 1, 1, 1, 1]], [[2, 1, 0.5, 3, 1.5]], [[10, 0.5, 0.5]]]

describe('segmentArcs', () => {
  it('sizes arcs proportionally to weight and covers the full circle', () => {
    const arcs = segmentArcs([1, 3])
    expect(arcs[0]).toEqual({ start: 0, end: 90 })
    expect(arcs[1]).toEqual({ start: 90, end: 360 })
  })
})

describe('labelFontSize', () => {
  it('keeps short labels full size and fits a long label against the narrow end', () => {
    const arc = { start: 40, end: 56 }
    expect(labelFontSize(arc, 1.2, 0.8, 16, 9)).toBe(16)
    const fitted = labelFontSize(arc, 6, 0.8, 16, 9)
    expect(fitted).toBeLessThan(16)
    expect(fitted).toBeGreaterThan(9)
    expect(radialLabelFits(arc, 6 * fitted, 0.8 * fitted)).toBe(true)
    expect(radialLabelFits(arc, 6 * (fitted + 0.1), 0.8 * (fitted + 0.1))).toBe(false)
  })

  it('respects the minimum and lets the renderer detect text that still needs shortening', () => {
    const arc = { start: 40, end: 43 }
    expect(labelFontSize(arc, 12, 0.8, 16, 9)).toBe(9)
    expect(radialLabelFits(arc, 12 * 9, 0.8 * 9)).toBe(false)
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
  it('draws both halves of the wheel when there is only one opponent', () => {
    const [fullCircle] = segmentArcs([1])
    expect(segmentPath(fullCircle, 95)).toBe('M0 -95 A95 95 0 0 1 0 95 A95 95 0 0 1 0 -95 Z')
  })

  it('uses the large-arc flag for arcs wider than 180 degrees', () => {
    expect(segmentPath({ start: 0, end: 270 }, 95)).toContain('0 1 1')
    expect(segmentPath({ start: 0, end: 90 }, 95)).toContain('0 0 1')
  })
})
