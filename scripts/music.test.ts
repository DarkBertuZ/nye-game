import { describe, expect, it } from 'vitest'
import { ffmpegArgs, fragmentDuration, segmentStart, songFromFilename } from './music.ts'

describe('segmentStart', () => {
  it('cuts short begin/end clips and a full reversed middle clip from a normal song', () => {
    expect(segmentStart('begin', 200)).toBe(0)
    expect(segmentStart('reversed', 200)).toBe(92.5)
    expect(segmentStart('end', 200)).toBe(192)
    expect(fragmentDuration('begin')).toBe(8)
    expect(fragmentDuration('end')).toBe(8)
    expect(fragmentDuration('reversed')).toBe(15)
  })

  it('uses the middle override for reversed, clamped to the song', () => {
    expect(segmentStart('reversed', 200, 62)).toBe(62)
    expect(segmentStart('reversed', 200, 500)).toBe(185)
    expect(segmentStart('begin', 200, 62)).toBe(0)
  })

  it('clamps every variant to 0 for songs shorter than a fragment', () => {
    for (const variant of ['begin', 'end', 'reversed'] as const) {
      expect(segmentStart(variant, 10)).toBe(0)
    }
  })
})

describe('ffmpegArgs', () => {
  it('reverses only the reversed variant and always strips metadata', () => {
    const reversed = ffmpegArgs('in.mp3', 'out.mp3', 'reversed', 10)
    const begin = ffmpegArgs('in.mp3', 'out.mp3', 'begin', 0)
    expect(reversed[reversed.indexOf('-af') + 1]).toMatch(/^areverse,/)
    expect(begin[begin.indexOf('-af') + 1]).not.toContain('areverse')
    for (const args of [reversed, begin]) {
      expect(args.slice(args.indexOf('-map_metadata'), args.indexOf('-map_metadata') + 2)).toEqual([
        '-map_metadata',
        '-1',
      ])
    }
  })
})

describe('songFromFilename', () => {
  it('drops the number prefix and the video suffix', () => {
    expect(songFromFilename('001 - Muse - Uprising [Official Video].mp3')).toEqual({
      artist: 'Muse',
      title: 'Uprising',
    })
    expect(songFromFilename('004 - Survivor - Eye Of The Tiger (Official HD Video).mp3')).toEqual({
      artist: 'Survivor',
      title: 'Eye Of The Tiger',
    })
  })

  it('keeps other brackets and handles a missing artist', () => {
    expect(songFromFilename('Queen - Under Pressure (feat. Bowie).mp3').title).toBe(
      'Under Pressure (feat. Bowie)',
    )
    expect(songFromFilename('Song.mp3')).toEqual({ artist: '', title: 'Song' })
  })
})
