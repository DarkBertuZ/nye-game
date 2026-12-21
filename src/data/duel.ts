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

export interface DuelWheelSegment {
  id: string
  label: string
  color: string
  weight: number
  money: number
}

export const duelWheelSegments: DuelWheelSegment[] = [
  { id: 'money-500', label: '+500', color: '#2a9d8f', weight: 2, money: 500 },
  { id: 'money-1000', label: '+1000', color: '#457b9d', weight: 2, money: 1000 },
  { id: 'money-2500', label: '+2500', color: '#8338ec', weight: 1, money: 2500 },
  { id: 'money-5000', label: '+5000', color: '#e63946', weight: 0.5, money: 5000 },
  { id: 'nothing', label: 'Niks', color: '#6c757d', weight: 1, money: 0 },
]

export function closestDuelWinners(answers: Record<string, number>, answer: number): string[] {
  const entries = Object.entries(answers)
  if (!entries.length) return []
  const closest = Math.min(...entries.map(([, guess]) => Math.abs(guess - answer)))
  return entries.filter(([, guess]) => Math.abs(guess - answer) === closest).map(([id]) => id)
}
