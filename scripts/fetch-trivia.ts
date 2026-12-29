// Usage: node scripts/fetch-trivia.ts [--preview] [--append] [--categories=science,geography] [--difficulties=easy,medium] [--per-category=50]
// Fetches trivia once at prep time; the result is committed so the game works offline.
// Needs DEEPL_API_KEY for the Dutch translations (not for --preview).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { TriviaQuestion } from '../src/data/triviaTypes.ts'
import { API_CATEGORIES, mapApiQuestion, withDutch, type ApiQuestion } from './trivia.ts'

const MAX_ATTEMPTS = 20
const MAX_TRANSLATE_ATTEMPTS = 5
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
const only = args.categories?.split(',')
const apiCategories = API_CATEGORIES.filter(([, name]) => !only || only.includes(name))
const preview = args.preview === 'true'
const append = args.append === 'true'
const deeplKey = process.env.DEEPL_API_KEY ?? ''

if (!preview && !deeplKey) {
  console.error('Set DEEPL_API_KEY to translate the questions to Dutch (see README.md).')
  process.exit(1)
}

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

async function translate(question: TriviaQuestion) {
  // Free keys end in ":fx" and only work on the free host.
  const host = deeplKey.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com'
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`https://${host}/v2/translate`, {
      method: 'POST',
      headers: {
        Authorization: `DeepL-Auth-Key ${deeplKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: [question.text, ...question.choices],
        source_lang: 'EN',
        target_lang: 'NL',
        // DeepL translates each text on its own; the question disambiguates short answers.
        context: `Quiz question: ${question.text} Answers: ${question.choices.join(', ')}`,
      }),
    })
    if (response.ok) {
      const { translations } = (await response.json()) as { translations: { text: string }[] }
      return withDutch(
        question,
        translations.map(({ text }) => text),
      )
    }
    const retryable = response.status === 429 || response.status >= 500
    if (!retryable || attempt === MAX_TRANSLATE_ATTEMPTS) {
      throw new Error(`DeepL -> HTTP ${response.status}: ${await response.text()}`)
    }
    await sleep(1000 * 2 ** attempt)
  }
}

if (preview) {
  for (const [category, apiCategory] of apiCategories) {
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
  const previous: TriviaQuestion[] = existsSync(OUTPUT)
    ? JSON.parse(readFileSync(OUTPUT, 'utf8'))
    : []
  const questions = new Map<string, TriviaQuestion>(append ? previous.map((q) => [q.id, q]) : [])
  for (const [category, apiCategory] of apiCategories) {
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
  const translated = new Map(previous.filter((q) => q.nl).map((q) => [q.id, q]))
  const output: TriviaQuestion[] = []
  for (const question of questions.values()) {
    const known = translated.get(question.id)
    output.push(known?.text === question.text ? known : await translate(question))
  }
  writeFileSync(OUTPUT, JSON.stringify(output, null, 2) + '\n')
  console.log(`Wrote ${output.length} questions`)
}
