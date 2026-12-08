import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { MotionGlobalConfig } from 'motion/react'
import { afterEach, vi } from 'vitest'

MotionGlobalConfig.skipAnimations = true

// jsdom has no canvas.
vi.mock('canvas-confetti', () => ({ default: vi.fn() }))

afterEach(() => {
  cleanup()
  localStorage.clear()
})
