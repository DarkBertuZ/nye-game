// Usage: npm run cut-music
// Cuts every MP3 in public/audio/copyright/fullsongs into 4 anonymous fragments (public/audio/copyright/fragments)
// and writes the manifest src/data/generated/music.json. Both are gitignored (copyright).
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import ffprobe from 'ffprobe-static'
import {
  ffmpegArgs,
  fragmentDuration,
  segmentStart,
  songFromFilename,
  VARIANTS,
  FRAGMENT_SECONDS,
} from './music.ts'

// ffmpeg-static's typings describe its ESM default export, but the runtime value is the binary path.
const ffmpegPath = createRequire(import.meta.url)('ffmpeg-static') as string | null

const SOURCE = fileURLToPath(new URL('../public/audio/copyright/fullsongs/', import.meta.url))
const FRAGMENTS = fileURLToPath(new URL('../public/audio/copyright/fragments/', import.meta.url))
const MANIFEST = new URL('../src/data/generated/music.json', import.meta.url)
const MIN_SECONDS_FOR_DISTINCT_FRAGMENTS = 3 * FRAGMENT_SECONDS

if (!ffmpegPath) throw new Error('ffmpeg-static has no binary for this platform')

interface Probe {
  format: { duration: string; tags?: Record<string, string> }
}

function probe(file: string): Probe {
  const json = execFileSync(ffprobe.path, ['-v', 'error', '-show_format', '-of', 'json', file], {
    encoding: 'utf8',
  })
  return JSON.parse(json) as Probe
}

// ID3 tag keys differ in case between files.
function tag(tags: Record<string, string> = {}, key: string): string {
  return (
    Object.entries(tags)
      .find(([name]) => name.toLowerCase() === key)?.[1]
      ?.trim() ?? ''
  )
}

const overridesFile = `${SOURCE}overrides.json`
const overrides: Record<string, { middleStart?: number }> = existsSync(overridesFile)
  ? JSON.parse(readFileSync(overridesFile, 'utf8'))
  : {}

const files = existsSync(SOURCE)
  ? readdirSync(SOURCE)
      .filter((name) => name.toLowerCase().endsWith('.mp3'))
      .sort()
  : []
if (files.length === 0) {
  console.error(`No MP3s found in ${SOURCE}`)
  process.exit(1)
}

rmSync(FRAGMENTS, { recursive: true, force: true })
mkdirSync(FRAGMENTS, { recursive: true })

const songs = files.flatMap((file, index) => {
  const { format } = probe(`${SOURCE}${file}`)
  const durationSeconds = Math.round(Number(format.duration))
  if (durationSeconds < FRAGMENT_SECONDS) {
    console.warn(`Skipped ${file}: shorter than ${FRAGMENT_SECONDS} s`)
    return []
  }
  if (durationSeconds < MIN_SECONDS_FOR_DISTINCT_FRAGMENTS) {
    console.warn(`${file}: shorter than ${MIN_SECONDS_FOR_DISTINCT_FRAGMENTS} s, fragments overlap`)
  }

  const fallback = songFromFilename(file)
  const artist = tag(format.tags, 'artist') || fallback.artist
  const title = tag(format.tags, 'title') || fallback.title
  if (!tag(format.tags, 'artist') || !tag(format.tags, 'title')) {
    console.warn(`${file}: no ID3 artist/title, using "${artist} - ${title}" from the filename`)
  }

  // Opaque id: neither the file name nor the tags of a fragment give the answer away.
  const id = `s${String(index + 1).padStart(3, '0')}`
  const variants = Object.fromEntries(
    VARIANTS.map((variant) => {
      const name = `${id}-${variant}.mp3`
      const start = segmentStart(variant, durationSeconds, overrides[file]?.middleStart)
      execFileSync(
        ffmpegPath,
        ffmpegArgs(`${SOURCE}${file}`, `${FRAGMENTS}${name}`, variant, start),
      )
      return [variant, name]
    }),
  )
  return [{ id, artist, title, durationSeconds, variants }]
})

writeFileSync(MANIFEST, JSON.stringify(songs, null, 2) + '\n')
const bytes = readdirSync(FRAGMENTS).reduce(
  (sum, name) => sum + statSync(`${FRAGMENTS}${name}`).size,
  0,
)
console.log(
  `${songs.length} songs, ${songs.length * VARIANTS.length} fragments (${VARIANTS.map((variant) => `${variant}: ${fragmentDuration(variant)} s`).join(', ')}), ${(bytes / 1e6).toFixed(1)} MB`,
)
