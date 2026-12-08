import confetti from 'canvas-confetti'

const COLORS = ['#ffd60a', '#e0a800', '#ffffff', '#8ecae6', '#e63946', '#80ed99']

export function confettiBurst() {
  void confetti({
    particleCount: 120,
    spread: 100,
    origin: { y: 0.6 },
    colors: COLORS,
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
