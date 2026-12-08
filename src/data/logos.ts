import logoData from './generated/logos.json'
import { excludedLogos } from './logo-excluded'

export interface Logo {
  // Namespaced ("logo:<slug>") so it can share usedQuestionIds with trivia ids.
  id: string
  slug: string
  title: string
  hex: string
  path: string
}

export const allLogos: Logo[] = logoData.map((logo) => ({ ...logo, id: `logo:${logo.slug}` }))

export const logos = allLogos.filter((logo) => !excludedLogos.includes(logo.slug))
