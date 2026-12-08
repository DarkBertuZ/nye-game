// Pure helpers of cut-music.ts (segments, ffmpeg arguments, filename parsing).
export const FRAGMENT_SECONDS = 15
export const FADE_SECONDS = 0.05
export const VARIANTS = ['begin', 'middle', 'end', 'reversed'] as const
export type Variant = (typeof VARIANTS)[number]

// Start (seconds) of a variant's fragment, clamped so it always lies inside the song.
// `reversed` is the middle fragment played backwards; `middleStart` is an optional per-song override.
export function segmentStart(variant: Variant, duration: number, middleStart?: number): number {
  const last = Math.max(0, duration - FRAGMENT_SECONDS)
  const start = variant === 'begin' ? 0 : variant === 'end' ? last : (middleStart ?? last / 2)
  return Math.min(Math.max(start, 0), last)
}

export function ffmpegArgs(
  input: string,
  output: string,
  variant: Variant,
  start: number,
): string[] {
  const fades = `afade=t=in:d=${FADE_SECONDS},afade=t=out:st=${FRAGMENT_SECONDS - FADE_SECONDS}:d=${FADE_SECONDS}`
  return [
    '-y',
    '-v',
    'error',
    '-ss',
    String(start),
    '-t',
    String(FRAGMENT_SECONDS),
    '-i',
    input,
    '-vn',
    '-map_metadata',
    '-1',
    '-write_id3v2',
    '0',
    '-af',
    variant === 'reversed' ? `areverse,${fades}` : fades,
    '-c:a',
    'libmp3lame',
    '-q:a',
    '4',
    output,
  ]
}

// "001 - Muse - Uprising [Official Video].mp3" -> Muse / Uprising. Used when the ID3 tags are empty.
export function songFromFilename(filename: string): { artist: string; title: string } {
  const name = filename
    .replace(/\.mp3$/i, '')
    .replace(/^\d+\s*-\s*/, '')
    .replace(/\s*[[(][^\])]*(official|video|lyric|audio|\bhd\b|remaster)[^\])]*[\])]/gi, '')
    .trim()
  const [artist, ...rest] = name.split(' - ')
  return rest.length > 0
    ? { artist: artist.trim(), title: rest.join(' - ').trim() }
    : { artist: '', title: name }
}
