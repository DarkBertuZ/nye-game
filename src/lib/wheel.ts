const FULL_TURNS = 5

const mod = (n: number, m: number) => ((n % m) + m) % m

// Angles are in degrees, clockwise from 12 o'clock where the pointer sits.
export function spinTarget(currentRotation: number, index: number, count: number): number {
  const segment = 360 / count
  const landing = mod(-(index + 0.5) * segment, 360)
  const delta = mod(landing - currentRotation, 360)
  return currentRotation + FULL_TURNS * 360 + delta
}

function point(angle: number, radius: number): string {
  const rad = (angle * Math.PI) / 180
  return `${(radius * Math.sin(rad)).toFixed(3)} ${(-radius * Math.cos(rad)).toFixed(3)}`
}

export function segmentPath(index: number, count: number, radius: number): string {
  const segment = 360 / count
  const largeArc = segment > 180 ? 1 : 0
  return `M0 0 L${point(index * segment, radius)} A${radius} ${radius} 0 ${largeArc} 1 ${point((index + 1) * segment, radius)} Z`
}
