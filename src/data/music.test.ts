import { describe, expect, it } from 'vitest'
import { availableClips, type MusicClip } from './music'

const clip = (songId: string, variant: string): MusicClip => ({
  id: `music:${songId}:${variant}`,
  songId,
  artist: 'A',
  title: 'T',
  file: `${songId}-${variant}.mp3`,
  duration: variant === 'begin' || variant === 'end' ? 8 : 15,
})
const variants = ['begin', 'end', 'reversed']
const clips = ['s001', 's002'].flatMap((song) => variants.map((variant) => clip(song, variant)))

describe('availableClips', () => {
  it('offers every clip while no song was used', () => {
    expect(availableClips(clips, [])).toEqual(clips)
  })

  it('excludes all variants of a song once any of its variants was used', () => {
    const available = availableClips(clips, ['music:s001:end'])
    expect(available.map((c) => c.songId)).toEqual(['s002', 's002', 's002'])
  })

  it('starts over with all clips once every song was used', () => {
    expect(availableClips(clips, ['music:s001:end', 'music:s002:begin'])).toEqual(clips)
  })
})
