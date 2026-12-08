import { describe, expect, it } from 'vitest'
import { FACE_TRANSFORMS, faceRotation } from './die'

type Vec = [number, number, number]
const rad = (deg: number) => (deg * Math.PI) / 180

// CSS rotation matrices applied to a vector.
const rotateX = (deg: number, [x, y, z]: Vec): Vec => [
  x,
  y * Math.cos(rad(deg)) - z * Math.sin(rad(deg)),
  y * Math.sin(rad(deg)) + z * Math.cos(rad(deg)),
]
const rotateY = (deg: number, [x, y, z]: Vec): Vec => [
  x * Math.cos(rad(deg)) + z * Math.sin(rad(deg)),
  y,
  -x * Math.sin(rad(deg)) + z * Math.cos(rad(deg)),
]

// Outward normal of a face, from its CSS transform.
function faceNormal(transform: string): Vec {
  const [, axis, deg] = /rotate([XY])\((-?\d+)deg\)/.exec(transform)!
  return axis === 'X' ? rotateX(Number(deg), [0, 0, 1]) : rotateY(Number(deg), [0, 0, 1])
}

describe('faceRotation', () => {
  it.each([1, 2, 3, 4, 5, 6])('turns face %i towards the viewer', (value) => {
    const { x, y } = faceRotation(value)
    const [nx, ny, nz] = rotateX(x, rotateY(y, faceNormal(FACE_TRANSFORMS[value])))
    expect(nx).toBeCloseTo(0)
    expect(ny).toBeCloseTo(0)
    expect(nz).toBeCloseTo(1)
  })

  it('places opposite faces on opposite sides', () => {
    for (const [a, b] of [
      [1, 6],
      [2, 5],
      [3, 4],
    ]) {
      const na = faceNormal(FACE_TRANSFORMS[a])
      const nb = faceNormal(FACE_TRANSFORMS[b])
      na.forEach((component, i) => expect(component + nb[i]).toBeCloseTo(0))
    }
  })
})
