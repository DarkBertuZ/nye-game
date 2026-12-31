import confetti from 'canvas-confetti'

const COLORS = ['#ffd60a', '#e0a800', '#ffffff', '#8ecae6', '#e63946', '#80ed99']

// `origin` as a fraction of the screen.
export function confettiBurst(
  origin: { x?: number; y: number } = { y: 0.6 },
  particleCount = 120,
  colors = COLORS,
) {
  void confetti({
    particleCount,
    spread: 100,
    origin,
    colors,
    disableForReducedMotion: true,
  })
}

// Confetti cannons from both sides for `seconds`; returns a function that stops them.
export function confettiCannons(seconds = 4): () => void {
  const end = Date.now() + seconds * 1000
  const timer = setInterval(() => {
    if (Date.now() > end) return clearInterval(timer)
    for (const x of [0, 1]) {
      void confetti({
        particleCount: 6,
        angle: x === 0 ? 60 : 120,
        spread: 60,
        origin: { x, y: 0.7 },
        colors: COLORS,
        disableForReducedMotion: true,
      })
    }
  }, 120)
  return () => clearInterval(timer)
}
