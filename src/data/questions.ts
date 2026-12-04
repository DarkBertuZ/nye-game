export interface Question {
  id: string
  text: string
  choices: string[]
  answerIndex: number
  // Fragment from a file in public/audio/ (gitignored); start and duration in seconds.
  audio?: { file: string; start: number; duration: number }
}

export const questions: Question[] = [
  {
    id: 'sample-1',
    text: 'In which year did the Berlin Wall fall?',
    choices: ['1987', '1989', '1991', '1993'],
    answerIndex: 1,
  },
  {
    id: 'sample-2',
    text: 'Which planet is known as the Red Planet?',
    choices: ['Venus', 'Jupiter', 'Mars', 'Mercury'],
    answerIndex: 2,
  },
  {
    id: 'sample-music-1',
    text: 'Who is the artist of this fragment?',
    choices: ['Artist A', 'Artist B', 'Artist C', 'Artist D'],
    answerIndex: 0,
    audio: { file: 'sample.mp3', start: 30, duration: 10 },
  },
]
