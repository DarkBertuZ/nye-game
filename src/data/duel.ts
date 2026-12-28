export interface DuelQuestion {
  id: string
  prompt: string
  answer: number
  unit: string
}

// Replace this small starter set with the final estimation-question collection.
export const duelQuestions: DuelQuestion[] = [
  {
    id: 'seconds-in-a-day',
    prompt: 'Hoeveel seconden zitten er in één etmaal?',
    answer: 86_400,
    unit: 'seconden',
  },
  {
    id: 'earth-circumference',
    prompt: 'Hoeveel kilometer is de omtrek van de aarde bij de evenaar?',
    answer: 40_075,
    unit: 'kilometer',
  },
  {
    id: 'meters-in-a-marathon',
    prompt: 'Hoeveel meter is een officiële marathon?',
    answer: 42_195,
    unit: 'meter',
  },
]

export function closestDuelWinners(answers: Record<string, number>, answer: number): string[] {
  const entries = Object.entries(answers)
  if (!entries.length) return []
  const closest = Math.min(...entries.map(([, guess]) => Math.abs(guess - answer)))
  return entries.filter(([, guess]) => Math.abs(guess - answer) === closest).map(([id]) => id)
}
