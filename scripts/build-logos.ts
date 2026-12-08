// Usage: node scripts/build-logos.ts
// Extracts the curated brands from simple-icons into src/data/generated/logos.json (committed, so the game works offline).
import { writeFileSync } from 'node:fs'
import * as simpleIcons from 'simple-icons'
import { LOGO_BRANDS } from './logo-brands.ts'

const OUTPUT = new URL('../src/data/generated/logos.json', import.meta.url)

const byTitle = new Map(
  Object.values(simpleIcons).flatMap((icon) =>
    typeof icon === 'object' && 'slug' in icon ? [[icon.title.toLowerCase(), icon] as const] : [],
  ),
)

const missing = LOGO_BRANDS.filter((title) => !byTitle.has(title.toLowerCase()))
if (missing.length > 0) {
  console.error(`Not in simple-icons: ${missing.join(', ')}`)
  process.exit(1)
}

const logos = new Map(
  LOGO_BRANDS.map((title) => {
    const { slug, title: name, hex, path } = byTitle.get(title.toLowerCase())!
    return [slug, { slug, title: name, hex, path }]
  }),
)
writeFileSync(OUTPUT, JSON.stringify([...logos.values()]) + '\n')
console.log(`Wrote ${logos.size} logos (${LOGO_BRANDS.length - logos.size} duplicates dropped)`)
