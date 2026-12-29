import { geographyQuestion } from './geography'
import type { Logo } from './logos'
import type { MusicClip } from './music'
import type { TextCategory, TriviaQuestion } from './triviaTypes'

// Spoiler-free stand-ins used when `gameConfig.testMode` is on.
const categories: TextCategory[] = ['sport', 'entertainment', 'food', 'world']

export const testQuestions: TriviaQuestion[] = categories.flatMap((category) =>
  [1, 2, 3].map((n) => ({
    id: `trivia:test-${category}-${n}`,
    category,
    difficulty: 'easy',
    text: `Test question ${n} (${category}). Which answer is correct?`,
    choices: ['Wrong answer A', 'Correct answer', 'Wrong answer C', 'Wrong answer D'],
    answerIndex: 1,
    nl: {
      text: `Testvraag ${n} (${category}). Welk antwoord is goed?`,
      choices: ['Fout antwoord A', 'Goed antwoord', 'Fout antwoord C', 'Fout antwoord D'],
    },
  })),
)

testQuestions.push(
  geographyQuestion('city', 'paris', 'easy', ['Londen', 'Parijs', 'Berlijn', 'Madrid'], 1),
  geographyQuestion('flag', 'nl', 'easy', ['België', 'Duitsland', 'Nederland', 'Frankrijk'], 2),
  geographyQuestion('map', 'be', 'easy', ['België', 'Spanje', 'Italië', 'Portugal'], 0),
)

const shapes = [
  { hex: 'E53935', path: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z' },
  { hex: '1E88E5', path: 'M3 3h18v18H3z' },
  { hex: '43A047', path: 'M12 2 22 22H2z' },
]

export const testLogos: Logo[] = shapes.map((shape, i) => ({
  ...shape,
  id: `logo:test-${i + 1}`,
  slug: `test-${i + 1}`,
  title: `Test logo ${i + 1}`,
}))

export const testClips: MusicClip[] = [1, 2, 3].map((n) => ({
  id: `music:test-${n}:begin`,
  songId: `test-${n}`,
  artist: 'Test artist',
  title: `Test song ${n}`,
  file: 'test-tone.wav',
  duration: 8,
  variant: 'intro',
}))
