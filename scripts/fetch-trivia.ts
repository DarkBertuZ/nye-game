// Usage: node scripts/fetch-trivia.ts [--preview] [--difficulties=easy,medium] [--per-category=50]
// Fetches trivia once at prep time; the result is committed so the game works offline.
import { writeFileSync } from 'node:fs'
import type { TriviaQuestion } from '../src/data/triviaTypes.ts'
import { API_CATEGORIES, mapApiQuestion, type ApiQuestion } from './trivia.ts'

const MAX_ATTEMPTS = 20
// The API allows 20 requests per 5 s.
const DELAY_MS = 300
const OUTPUT = new URL('../src/data/generated/trivia.json', import.meta.url)

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = 'true'] = arg.replace(/^--/, '').split('=')
    return [key, value]
  }),
)
const difficulties = (args.difficulties ?? 'easy,medium').split(',')
const perCategory = Number(args['per-category'] ?? 50)
const preview = args.preview === 'true'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function fetchBatch(apiCategory: string, difficulty: string, limit: number) {
  const url = new URL('https://the-trivia-api.com/v2/questions')
  url.search = new URLSearchParams({
    categories: apiCategory,
    difficulties: difficulty,
    isNiche: 'false',
    limit: String(limit),
  }).toString()
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} -> HTTP ${response.status}`)
  await sleep(DELAY_MS)
  return (await response.json()) as ApiQuestion[]
}

if (preview) {
  for (const [category, apiCategory] of API_CATEGORIES) {
    for (const difficulty of difficulties) {
      console.log(`\n## ${category} / ${apiCategory} / ${difficulty}`)
      for (const api of await fetchBatch(apiCategory, difficulty, 5)) {
        const q = mapApiQuestion(api, category)
        if (q) {
          const choices = q.choices.map((c, i) => (i === q.answerIndex ? `[${c}]` : c))
          console.log(`- ${q.text}\n    ${choices.join(' | ')}`)
        }
      }
    }
  }
} else {
  const questions = new Map<string, TriviaQuestion>()
  for (const [category, apiCategory] of API_CATEGORIES) {
    let count = 0
    for (let attempt = 0; attempt < MAX_ATTEMPTS && count < perCategory; attempt++) {
      for (const api of await fetchBatch(apiCategory, difficulties.join(','), 50)) {
        const q = mapApiQuestion(api, category)
        if (q && count < perCategory && !questions.has(q.id)) {
          questions.set(q.id, q)
          count++
        }
      }
    }
    console.log(`${apiCategory}: ${count}`)
  }
  writeFileSync(OUTPUT, JSON.stringify([...questions.values()], null, 2) + '\n')
  console.log(`Wrote ${questions.size} questions`)
}
