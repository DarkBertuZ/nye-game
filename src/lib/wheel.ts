const FULL_TURNS = 5

const mod = (n: number, m: number) => ((n % m) + m) % m

export interface Arc {
  start: number
  end: number
}

export function radialLabelFits(arc: Arc, width: number, height: number): boolean {
  const halfAngle = (Math.min(arc.end - arc.start, 180) * Math.PI) / 360
  const inner = 90 - width
  return inner >= 15 - 0.001 && height / 2 <= inner * Math.tan(halfAngle) + 0.001
}

export function labelFontSize(
  arc: Arc,
  widthPerUnit: number,
  heightPerUnit: number,
  base: number,
  minimum: number,
): number {
  const tangent = Math.tan((Math.min(arc.end - arc.start, 180) * Math.PI) / 360)
  const radialLimit = 75 / widthPerUnit
  const angleLimit = 90 / (widthPerUnit + heightPerUnit / (2 * tangent))
  return Math.max(minimum, Math.min(base, radialLimit, angleLimit))
}

// Angles are in degrees, clockwise from 12 o'clock where the pointer sits.
// A segment's arc is proportional to its weight.
export function segmentArcs(weights: number[]): Arc[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let start = 0
  return weights.map((weight) => {
    const end = start + (weight / total) * 360
    const arc = { start, end }
    start = end
    return arc
  })
}

// Weighted random pick; segments with weight <= 0 are never picked.
export function pickSegment(weights: number[], rng: () => number = Math.random): number {
  const total = weights.reduce((sum, weight) => sum + Math.max(weight, 0), 0)
  let threshold = rng() * total
  let last = -1
  for (let i = 0; i < weights.length; i++) {
    if (weights[i] <= 0) continue
    last = i
    threshold -= weights[i]
    if (threshold < 0) return i
  }
  return last
}

// Rotation that brings the middle of segment `index` under the pointer.
export function spinTarget(currentRotation: number, weights: number[], index: number): number {
  const { start, end } = segmentArcs(weights)[index]
  const landing = mod(-(start + end) / 2, 360)
  const delta = mod(landing - currentRotation, 360)
  return currentRotation + FULL_TURNS * 360 + delta
}

// Index of the segment under the pointer for a given wheel rotation.
export function segmentAt(weights: number[], rotation: number): number {
  const pointer = mod(-rotation, 360)
  const arcs = segmentArcs(weights)
  const index = arcs.findIndex(({ start, end }) => pointer >= start && pointer < end)
  return index === -1 ? arcs.length - 1 : index
}

function point(angle: number, radius: number): string {
  const rad = (angle * Math.PI) / 180
  return `${(radius * Math.sin(rad)).toFixed(3)} ${(-radius * Math.cos(rad)).toFixed(3)}`
}

export function segmentPath({ start, end }: Arc, radius: number): string {
  if (end - start === 360) {
    const arc = `A${radius} ${radius} 0 0 1`
    return `M0 ${-radius} ${arc} 0 ${radius} ${arc} 0 ${-radius} Z`
  }
  const largeArc = end - start > 180 ? 1 : 0
  return `M0 0 L${point(start, radius)} A${radius} ${radius} 0 ${largeArc} 1 ${point(end, radius)} Z`
}
