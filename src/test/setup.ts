import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { MotionGlobalConfig } from 'motion/react'
import { afterEach, vi } from 'vitest'

MotionGlobalConfig.skipAnimations = true

// jsdom has no canvas.
vi.mock('canvas-confetti', () => ({
  default: Object.assign(vi.fn(), {
    create: () => Object.assign(vi.fn(), { reset: vi.fn() }),
  }),
}))

// jsdom has no media playback; Howler falls back to HTML5 audio there.
if (typeof HTMLMediaElement !== 'undefined') {
  HTMLMediaElement.prototype.load = () => {}
  HTMLMediaElement.prototype.play = () => Promise.resolve()
  HTMLMediaElement.prototype.pause = () => {}
}

// Tests assert on the real data, so run them with the dummy test mode off.
vi.mock('../config/game.config', async (importOriginal) => {
  const { gameConfig } = await importOriginal<typeof import('../config/game.config')>()
  return { gameConfig: { ...gameConfig, testMode: false } }
})

afterEach(() => {
  cleanup()
  globalThis.localStorage?.clear()
})
