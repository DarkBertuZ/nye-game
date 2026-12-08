export interface Point {
  x: number
  y: number
}

export interface SpinePoint extends Point {
  // Direction of the body at this point (head -> tail), in degrees.
  angle: number
  width: number
}

export const SNAKE_WIDTH = 16

type Curve = [Point, Point, Point, Point]

// Cubic bezier from head to tail with a gentle S-bend.
export function snakeCurve(head: Point, tail: Point): Curve {
  const length = Math.hypot(tail.x - head.x, tail.y - head.y)
  const d = { x: (tail.x - head.x) / length, y: (tail.y - head.y) / length }
  const n = { x: -d.y, y: d.x }
  const bend = length * 0.18
  const along = (fraction: number, side: number) => ({
    x: head.x + d.x * length * fraction + n.x * bend * side,
    y: head.y + d.y * length * fraction + n.y * bend * side,
  })
  return [head, along(1 / 3, 1), along(2 / 3, -1), tail]
}

function bezier([p0, p1, p2, p3]: Curve, t: number): Point {
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  }
}

function derivative([p0, p1, p2, p3]: Curve, t: number): Point {
  const u = 1 - t
  return {
    x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
    y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
  }
}

// Full width behind the head, tapering to a point at the tail.
export const snakeWidth = (t: number) => SNAKE_WIDTH * (1 - t * t)

export function snakeSpine(head: Point, tail: Point, samples = 32): SpinePoint[] {
  const curve = snakeCurve(head, tail)
  return Array.from({ length: samples + 1 }, (_, i) => {
    const t = i / samples
    const { x, y } = bezier(curve, t)
    const tangent = derivative(curve, t)
    return { x, y, angle: (Math.atan2(tangent.y, tangent.x) * 180) / Math.PI, width: snakeWidth(t) }
  })
}

// Closed outline of the body: along the left side to the tail, back along the right side.
export function snakeOutline(spine: SpinePoint[]): string {
  const side = (point: SpinePoint, sign: number) => {
    const rad = (point.angle * Math.PI) / 180
    const offset = (point.width / 2) * sign
    return `${(point.x - Math.sin(rad) * offset).toFixed(1)} ${(point.y + Math.cos(rad) * offset).toFixed(1)}`
  }
  const left = spine.map((point) => side(point, 1))
  const right = spine.map((point) => side(point, -1)).reverse()
  return `M${left.join(' L')} L${right.join(' L')} Z`
}
